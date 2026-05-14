"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Plus, Trash2, MapPin } from "lucide-react";
import { useSession } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, Input, Label } from "@saas/ui";
import { toast } from "sonner";

const addressSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  address1: z.string().min(1),
  address2: z.string().optional(),
  city: z.string().min(1),
  state: z.string().optional(),
  postalCode: z.string().min(1),
  country: z.string().length(2),
  phone: z.string().optional(),
  isDefault: z.boolean().default(false),
});

type AddressFormValues = z.infer<typeof addressSchema>;

export default function AddressesPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/login?callbackUrl=/account/addresses");
      return;
    }
    if (status === "authenticated") {
      fetch("/api/account/addresses")
        .then((r) => r.json())
        .then((data) => {
          setAddresses(data.addresses ?? []);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
  }, [status, router]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: { country: "US", isDefault: false },
  });

  const onSubmit = async (values: AddressFormValues) => {
    try {
      const res = await fetch("/api/account/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) throw new Error();
      const newAddr = await res.json();
      setAddresses((prev) => [...prev, newAddr]);
      toast.success("Address saved");
      setShowForm(false);
      reset();
    } catch {
      toast.error("Failed to save address");
    }
  };

  const deleteAddress = async (id: string) => {
    try {
      await fetch(`/api/account/addresses/${id}`, { method: "DELETE" });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      toast.success("Address removed");
    } catch {
      toast.error("Failed to remove address");
    }
  };

  if (status === "loading" || loading) {
    return (
      <div className="container py-10 max-w-2xl">
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container py-10 max-w-2xl">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/account" className="text-muted-foreground hover:text-foreground text-sm">
          Account
        </Link>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
        <span className="font-semibold">Addresses</span>
      </div>

      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">Saved Addresses</h1>
        {!showForm && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4 mr-1" /> Add Address
          </Button>
        )}
      </div>

      {addresses.length === 0 && !showForm ? (
        <div className="text-center py-12 border rounded-xl">
          <MapPin className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-40" />
          <p className="text-muted-foreground mb-4">No saved addresses yet</p>
          <Button onClick={() => setShowForm(true)} size="sm">
            <Plus className="h-4 w-4 mr-1" /> Add Your First Address
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {addresses.map((addr) => (
            <div key={addr.id} className="border rounded-xl p-4 flex justify-between items-start">
              <address className="text-sm not-italic space-y-0.5">
                {addr.isDefault && (
                  <span className="inline-block text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium mb-1">
                    Default
                  </span>
                )}
                <p className="font-medium">
                  {addr.firstName} {addr.lastName}
                </p>
                <p className="text-muted-foreground">{addr.address1}</p>
                {addr.address2 && <p className="text-muted-foreground">{addr.address2}</p>}
                <p className="text-muted-foreground">
                  {addr.city}, {addr.state} {addr.postalCode}
                </p>
                <p className="text-muted-foreground">{addr.country}</p>
                {addr.phone && <p className="text-muted-foreground">{addr.phone}</p>}
              </address>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => deleteAddress(addr.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="border rounded-xl p-6 space-y-4 mt-4"
        >
          <h2 className="font-semibold">New Address</h2>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>First Name *</Label>
              <Input {...register("firstName")} />
              {errors.firstName && <p className="text-destructive text-xs">Required</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Last Name *</Label>
              <Input {...register("lastName")} />
              {errors.lastName && <p className="text-destructive text-xs">Required</p>}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Address Line 1 *</Label>
            <Input {...register("address1")} placeholder="Street address" />
            {errors.address1 && <p className="text-destructive text-xs">Required</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Address Line 2</Label>
            <Input {...register("address2")} placeholder="Apt, suite, unit..." />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>City *</Label>
              <Input {...register("city")} />
            </div>
            <div className="space-y-1.5">
              <Label>State</Label>
              <Input {...register("state")} placeholder="CA" />
            </div>
            <div className="space-y-1.5">
              <Label>ZIP Code *</Label>
              <Input {...register("postalCode")} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Country * (ISO code)</Label>
            <Input {...register("country")} placeholder="US" maxLength={2} />
          </div>

          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input {...register("phone")} type="tel" placeholder="+1 (555) 000-0000" />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isDefault"
              {...register("isDefault")}
              className="rounded"
            />
            <Label htmlFor="isDefault">Set as default address</Label>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => { setShowForm(false); reset(); }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} loading={isSubmitting}>
              Save Address
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
