"use client";

import { useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Label } from "@saas/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@saas/ui";

interface Order {
  id: string;
  status: string;
  paymentStatus: string;
  total: number | { toNumber: () => number };
  refundedAmount: number | { toNumber: () => number };
  stripeChargeId?: string | null;
  fulfillmentStatus: string;
}

function toNum(v: number | { toNumber: () => number }): number {
  return typeof v === "number" ? v : v.toNumber();
}

export default function OrderActions({ order }: { order: Order }) {
  const [newStatus, setNewStatus] = useState(order.status);
  const [trackingNumber, setTrackingNumber] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const utils = trpc.useUtils();

  const updateStatus = trpc.orders.updateStatus.useMutation({
    onSuccess: () => {
      toast.success("Order status updated");
      utils.orders.byId.invalidate({ id: order.id });
    },
    onError: (err) => toast.error(err.message),
  });

  const fulfill = trpc.orders.fulfill.useMutation({
    onSuccess: () => {
      toast.success("Order fulfilled");
      utils.orders.byId.invalidate({ id: order.id });
    },
    onError: (err) => toast.error(err.message),
  });

  const refund = trpc.orders.refund.useMutation({
    onSuccess: () => {
      toast.success("Refund issued");
      utils.orders.byId.invalidate({ id: order.id });
    },
    onError: (err) => toast.error(err.message),
  });

  const maxRefundable = toNum(order.total) - toNum(order.refundedAmount);
  const canRefund = order.paymentStatus === "PAID" && maxRefundable > 0;
  const canFulfill = order.fulfillmentStatus === "UNFULFILLED" && order.paymentStatus === "PAID";

  return (
    <div className="space-y-4">
      {/* Update Status */}
      <Card>
        <CardHeader><CardTitle className="text-sm">Update Status</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Select value={newStatus} onValueChange={setNewStatus}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["PENDING","CONFIRMED","PROCESSING","SHIPPED","DELIVERED","CANCELLED"].map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            className="w-full"
            disabled={newStatus === order.status || updateStatus.isPending}
            onClick={() => updateStatus.mutate({ id: order.id, status: newStatus as "CONFIRMED" })}
          >
            Update Status
          </Button>
        </CardContent>
      </Card>

      {/* Fulfill */}
      {canFulfill && (
        <Card>
          <CardHeader><CardTitle className="text-sm">Fulfill Order</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-xs">Tracking Number</Label>
              <Input
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="1Z999AA1..."
                className="h-9 mt-1"
              />
            </div>
            <Button
              size="sm"
              className="w-full"
              disabled={fulfill.isPending}
              onClick={() => fulfill.mutate({
                id: order.id,
                data: { trackingNumber: trackingNumber || undefined, notifyCustomer: true },
              })}
            >
              Mark as Fulfilled
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Refund */}
      {canRefund && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Issue Refund</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Max refundable: ${maxRefundable.toFixed(2)}
            </p>
            <div>
              <Label className="text-xs">Refund Amount</Label>
              <Input
                type="number"
                step="0.01"
                max={maxRefundable}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                placeholder={maxRefundable.toFixed(2)}
                className="h-9 mt-1"
              />
            </div>
            <Button
              size="sm"
              variant="destructive"
              className="w-full"
              disabled={!refundAmount || Number(refundAmount) <= 0 || refund.isPending}
              onClick={() => refund.mutate({
                id: order.id,
                data: { amount: Number(refundAmount), notifyCustomer: true },
              })}
            >
              Issue Refund
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
