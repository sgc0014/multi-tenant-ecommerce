"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { addressSchema } from "@saas/validators";
import { z } from "zod";
import { trpc } from "@/lib/trpc";
import { useCart } from "@/providers/cart-provider";
import { Button } from "@saas/ui";
import { Input } from "@saas/ui";
import { Label } from "@saas/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@saas/ui";
import { formatCurrency } from "@saas/ui";
import { v4 as uuidv4 } from "uuid";

const stripePromise = loadStripe(
  process.env["NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"] ?? ""
);

type AddressForm = z.infer<typeof addressSchema>;

// ── Step 1: Address form ──────────────────────────────────────

function AddressStep({
  onNext,
}: {
  onNext: (address: AddressForm) => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AddressForm>({
    resolver: zodResolver(addressSchema),
  });

  return (
    <form onSubmit={handleSubmit(onNext)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="firstName">First Name</Label>
          <Input id="firstName" {...register("firstName")} />
          {errors.firstName && (
            <p className="text-xs text-destructive mt-1">{errors.firstName.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="lastName">Last Name</Label>
          <Input id="lastName" {...register("lastName")} />
          {errors.lastName && (
            <p className="text-xs text-destructive mt-1">{errors.lastName.message}</p>
          )}
        </div>
      </div>
      <div>
        <Label htmlFor="address1">Address</Label>
        <Input id="address1" {...register("address1")} placeholder="123 Main St" />
        {errors.address1 && (
          <p className="text-xs text-destructive mt-1">{errors.address1.message}</p>
        )}
      </div>
      <div>
        <Label htmlFor="address2">Apartment, suite, etc. (optional)</Label>
        <Input id="address2" {...register("address2")} placeholder="Apt 4B" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="city">City</Label>
          <Input id="city" {...register("city")} />
          {errors.city && (
            <p className="text-xs text-destructive mt-1">{errors.city.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="state">State / Province</Label>
          <Input id="state" {...register("state")} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="postalCode">Postal Code</Label>
          <Input id="postalCode" {...register("postalCode")} />
          {errors.postalCode && (
            <p className="text-xs text-destructive mt-1">{errors.postalCode.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="country">Country (ISO code)</Label>
          <Input id="country" {...register("country")} maxLength={2} placeholder="US" />
          {errors.country && (
            <p className="text-xs text-destructive mt-1">{errors.country.message}</p>
          )}
        </div>
      </div>
      <div>
        <Label htmlFor="phone">Phone (optional)</Label>
        <Input id="phone" type="tel" {...register("phone")} />
      </div>
      <Button type="submit" className="w-full">
        Continue to Payment
      </Button>
    </form>
  );
}

// ── Step 2: Payment form ──────────────────────────────────────

function PaymentStep({
  clientSecret,
  total,
  currency,
  onSuccess,
  onBack,
}: {
  clientSecret: string;
  total: number;
  currency: string;
  onSuccess: () => void;
  onBack: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setProcessing(true);
    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: `${window.location.origin}/checkout/success`,
      },
      redirect: "if_required",
    });

    if (error) {
      toast.error(error.message ?? "Payment failed");
      setProcessing(false);
    } else {
      onSuccess();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      <div className="flex gap-3 mt-6">
        <Button type="button" variant="outline" onClick={onBack} className="flex-1">
          Back
        </Button>
        <Button type="submit" disabled={!stripe || processing} loading={processing} className="flex-1">
          Pay {formatCurrency(total, currency)}
        </Button>
      </div>
    </form>
  );
}

// ── Main Checkout Component ───────────────────────────────────

export default function CheckoutClient() {
  const { items, total: cartTotal, clearCart } = useCart();
  const [step, setStep] = useState<"address" | "payment" | "success">("address");
  const [shippingAddress, setShippingAddress] = useState<AddressForm | null>(null);
  const [checkoutData, setCheckoutData] = useState<{
    clientSecret: string;
    total: number;
    currency: string;
  } | null>(null);
  const [couponCode, setCouponCode] = useState("");

  const createPaymentIntent = trpc.checkout.createPaymentIntent.useMutation({
    onError: (err) => toast.error(err.message),
  });

  async function handleAddressSubmit(address: AddressForm) {
    setShippingAddress(address);

    const result = await createPaymentIntent.mutateAsync({
      items: items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity: i.quantity,
      })),
      shippingAddress: address,
      couponCode: couponCode || undefined,
      idempotencyKey: uuidv4(),
    });

    setCheckoutData({
      clientSecret: result.clientSecret ?? "",
      total: result.total,
      currency: "USD",
    });
    setStep("payment");
  }

  if (items.length === 0 && step !== "success") {
    return (
      <div className="container py-16 text-center">
        <p className="text-muted-foreground">Your cart is empty.</p>
      </div>
    );
  }

  if (step === "success") {
    return (
      <div className="container py-16 text-center max-w-md mx-auto">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <svg className="h-8 w-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold mb-2">Order Placed!</h1>
        <p className="text-muted-foreground mb-6">
          Thank you for your order. You&apos;ll receive a confirmation email shortly.
        </p>
        <Button asChild>
          <a href="/">Continue Shopping</a>
        </Button>
      </div>
    );
  }

  return (
    <div className="container py-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-8">Checkout</h1>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Left: Form */}
        <div className="lg:col-span-3">
          {/* Steps indicator */}
          <div className="flex items-center gap-2 mb-6 text-sm">
            <span className={step === "address" ? "font-semibold" : "text-muted-foreground"}>
              1. Shipping
            </span>
            <span className="text-muted-foreground">→</span>
            <span className={step === "payment" ? "font-semibold" : "text-muted-foreground"}>
              2. Payment
            </span>
          </div>

          {step === "address" && (
            <Card>
              <CardHeader>
                <CardTitle>Shipping Address</CardTitle>
              </CardHeader>
              <CardContent>
                <AddressStep onNext={handleAddressSubmit} />
              </CardContent>
            </Card>
          )}

          {step === "payment" && checkoutData && (
            <Card>
              <CardHeader>
                <CardTitle>Payment</CardTitle>
              </CardHeader>
              <CardContent>
                <Elements
                  stripe={stripePromise}
                  options={{ clientSecret: checkoutData.clientSecret }}
                >
                  <PaymentStep
                    clientSecret={checkoutData.clientSecret}
                    total={checkoutData.total}
                    currency={checkoutData.currency}
                    onSuccess={() => {
                      clearCart();
                      setStep("success");
                    }}
                    onBack={() => setStep("address")}
                  />
                </Elements>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: Order summary */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {items.map((item) => (
                <div
                  key={`${item.productId}-${item.variantId ?? "default"}`}
                  className="flex justify-between text-sm"
                >
                  <span className="text-muted-foreground">
                    {item.name}
                    {item.variantTitle && ` (${item.variantTitle})`} × {item.quantity}
                  </span>
                  <span className="font-medium">{formatCurrency(item.price * item.quantity)}</span>
                </div>
              ))}

              {/* Coupon */}
              {step === "address" && (
                <div className="flex gap-2">
                  <Input
                    placeholder="Coupon code"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    className="h-9 text-sm"
                  />
                  <Button variant="outline" size="sm" className="h-9">
                    Apply
                  </Button>
                </div>
              )}

              <div className="border-t pt-3 space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{formatCurrency(cartTotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Shipping</span>
                  <span className="text-muted-foreground">Calculated at next step</span>
                </div>
                <div className="flex justify-between font-semibold pt-1 border-t">
                  <span>Total</span>
                  <span>{formatCurrency(checkoutData?.total ?? cartTotal)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
