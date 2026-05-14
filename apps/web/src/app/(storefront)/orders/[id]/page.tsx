import { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@saas/db";
import { formatDate, formatCurrency } from "@saas/ui";
import Link from "next/link";
import {
  Package, Truck, CheckCircle, Clock, XCircle, MapPin, ChevronRight,
} from "lucide-react";

interface Props { params: { id: string } }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? "";
  const order = await prisma.order.findFirst({
    where: { id: params.id, tenantId },
    select: { orderNumber: true },
  });
  return { title: order ? `Order #${order.orderNumber}` : "Order Not Found" };
}

const statusConfig: Record<
  string,
  { label: string; icon: typeof Package; color: string; description: string }
> = {
  PENDING: {
    label: "Pending",
    icon: Clock,
    color: "text-yellow-600",
    description: "Your order has been received and is awaiting confirmation.",
  },
  CONFIRMED: {
    label: "Confirmed",
    icon: CheckCircle,
    color: "text-blue-600",
    description: "Your order has been confirmed and is being prepared.",
  },
  PROCESSING: {
    label: "Processing",
    icon: Package,
    color: "text-blue-600",
    description: "Your order is being packed and prepared for shipment.",
  },
  SHIPPED: {
    label: "Shipped",
    icon: Truck,
    color: "text-purple-600",
    description: "Your order is on its way!",
  },
  DELIVERED: {
    label: "Delivered",
    icon: CheckCircle,
    color: "text-green-600",
    description: "Your order has been delivered.",
  },
  CANCELLED: {
    label: "Cancelled",
    icon: XCircle,
    color: "text-red-600",
    description: "This order has been cancelled.",
  },
  REFUNDED: {
    label: "Refunded",
    icon: XCircle,
    color: "text-red-600",
    description: "This order has been refunded.",
  },
};

const STATUS_STEPS = ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"] as const;

export default async function OrderTrackingPage({ params }: Props) {
  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? "";

  const order = await prisma.order.findFirst({
    where: { id: params.id, tenantId },
    include: {
      items: {
        include: {
          product: { select: { name: true, slug: true } },
          variant: { select: { title: true } },
        },
      },
      events: { orderBy: { createdAt: "asc" }, take: 20 },
    },
  });

  if (!order) notFound();

  const config = statusConfig[order.status] ?? statusConfig["PENDING"];
  const StatusIcon = config.icon;

  const currentStepIndex = STATUS_STEPS.indexOf(order.status as any);

  return (
    <div className="container py-10 max-w-3xl">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-sm text-muted-foreground mb-8">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="h-4 w-4" />
        <span>Order #{order.orderNumber}</span>
      </nav>

      <div className="flex items-center gap-3 mb-6">
        <div className={`p-2 rounded-full bg-muted ${config.color}`}>
          <StatusIcon className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold">Order #{order.orderNumber}</h1>
          <p className="text-muted-foreground text-sm">{config.description}</p>
        </div>
      </div>

      {/* Progress tracker */}
      {!["CANCELLED", "REFUNDED"].includes(order.status) && (
        <div className="rounded-xl border p-6 mb-6">
          <div className="flex items-center">
            {STATUS_STEPS.map((step, idx) => {
              const stepConfig = statusConfig[step]!;
              const StepIcon = stepConfig.icon;
              const isDone = currentStepIndex >= idx;
              const isCurrent = currentStepIndex === idx;

              return (
                <div key={step} className="flex items-center flex-1">
                  <div className="flex flex-col items-center gap-1">
                    <div
                      className={`h-9 w-9 rounded-full flex items-center justify-center border-2 transition-colors ${
                        isDone
                          ? "bg-primary border-primary text-primary-foreground"
                          : "border-border text-muted-foreground"
                      } ${isCurrent ? "ring-2 ring-primary/30 ring-offset-2" : ""}`}
                    >
                      <StepIcon className="h-4 w-4" />
                    </div>
                    <span
                      className={`text-xs font-medium ${isDone ? "text-primary" : "text-muted-foreground"}`}
                    >
                      {stepConfig.label}
                    </span>
                  </div>
                  {idx < STATUS_STEPS.length - 1 && (
                    <div
                      className={`flex-1 h-0.5 mx-1 mb-4 transition-colors ${
                        currentStepIndex > idx ? "bg-primary" : "bg-border"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tracking info */}
      {order.trackingNumber && (
        <div className="rounded-xl border p-5 mb-6 bg-blue-50/50">
          <div className="flex items-center gap-2 mb-2">
            <Truck className="h-5 w-5 text-blue-600" />
            <h2 className="font-semibold text-blue-900">Tracking Information</h2>
          </div>
          <p className="text-sm text-blue-800">
            Carrier:{" "}
            <span className="font-medium">
              {order.shippingCarrier ?? "Not specified"}
            </span>
          </p>
          <p className="text-sm text-blue-800">
            Tracking number:{" "}
            {order.trackingUrl ? (
              <a
                href={order.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono font-medium underline"
              >
                {order.trackingNumber}
              </a>
            ) : (
              <span className="font-mono font-medium">{order.trackingNumber}</span>
            )}
          </p>
          {order.shippedAt && (
            <p className="text-xs text-blue-700 mt-1">
              Shipped on {formatDate(order.shippedAt)}
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Order items */}
        <div className="rounded-xl border p-5">
          <h2 className="font-semibold mb-4">Items Ordered</h2>
          <div className="space-y-3">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between items-start text-sm">
                <div>
                  <p className="font-medium">
                    {item.product ? (
                      <Link href={`/products/${item.product.slug}`} className="hover:underline">
                        {item.name}
                      </Link>
                    ) : (
                      item.name
                    )}
                  </p>
                  {item.variant && (
                    <p className="text-xs text-muted-foreground">{item.variant.title}</p>
                  )}
                  <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>
                </div>
                <p className="font-medium">{formatCurrency(Number(item.totalPrice))}</p>
              </div>
            ))}
          </div>

          <div className="border-t mt-4 pt-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{formatCurrency(Number(order.subtotal))}</span>
            </div>
            {Number(order.discountAmount) > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Discount</span>
                <span>-{formatCurrency(Number(order.discountAmount))}</span>
              </div>
            )}
            <div className="flex justify-between text-muted-foreground">
              <span>Shipping</span>
              <span>
                {Number(order.shippingCost) === 0
                  ? "Free"
                  : formatCurrency(Number(order.shippingCost))}
              </span>
            </div>
            {Number(order.taxAmount) > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Tax</span>
                <span>{formatCurrency(Number(order.taxAmount))}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-base pt-1 border-t">
              <span>Total</span>
              <span>{formatCurrency(Number(order.total))}</span>
            </div>
          </div>
        </div>

        {/* Shipping address */}
        {order.shippingAddress1 && (
          <div className="rounded-xl border p-5">
            <h2 className="font-semibold mb-4 flex items-center gap-2">
              <MapPin className="h-4 w-4" /> Shipping Address
            </h2>
            <address className="text-sm text-muted-foreground not-italic space-y-0.5">
              {(order.shippingFirstName || order.shippingLastName) && (
                <p className="font-medium text-foreground">
                  {order.shippingFirstName} {order.shippingLastName}
                </p>
              )}
              <p>{order.shippingAddress1}</p>
              {order.shippingAddress2 && <p>{order.shippingAddress2}</p>}
              <p>
                {order.shippingCity}, {order.shippingState} {order.shippingPostalCode}
              </p>
              <p>{order.shippingCountry}</p>
              {order.shippingPhone && <p className="mt-1">{order.shippingPhone}</p>}
            </address>
          </div>
        )}
      </div>

      {/* Order timeline */}
      {order.events.length > 0 && (
        <div className="rounded-xl border p-5">
          <h2 className="font-semibold mb-4">Order Timeline</h2>
          <div className="space-y-4">
            {order.events.map((event, idx) => (
              <div key={event.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div className="h-2.5 w-2.5 rounded-full bg-primary mt-1 flex-shrink-0" />
                  {idx < order.events.length - 1 && (
                    <div className="w-px flex-1 bg-border mt-1" />
                  )}
                </div>
                <div className="pb-4">
                  <p className="text-sm font-medium">{event.message}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(event.createdAt, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
