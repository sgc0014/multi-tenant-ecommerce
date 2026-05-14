"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Button, Dialog, Input, Label, Select,
  SelectContent, SelectItem, SelectTrigger, SelectValue, Switch,
} from "@saas/ui";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Plus, Pencil, Trash2 } from "lucide-react";

const couponFormSchema = z.object({
  code: z.string().min(3).max(50).regex(/^[A-Z0-9_-]+$/, "Uppercase letters, numbers, hyphens only"),
  type: z.enum(["PERCENTAGE", "FIXED", "FREE_SHIPPING", "BUY_X_GET_Y"]),
  value: z.number().min(0),
  minOrderAmount: z.number().min(0).optional().nullable(),
  maxDiscountAmount: z.number().min(0).optional().nullable(),
  usageLimit: z.number().int().min(1).optional().nullable(),
  startsAt: z.string().optional(),
  expiresAt: z.string().optional(),
  isActive: z.boolean().default(true),
});

type FormValues = z.infer<typeof couponFormSchema>;

interface Coupon {
  id: string;
  code: string;
  type: string;
  value: number;
  minOrderAmount?: number | null;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  expiresAt?: Date | null;
  isActive: boolean;
}

interface Props {
  mode: "create" | "edit";
  coupon?: Coupon;
}

export default function CouponActions({ mode, coupon }: Props) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(couponFormSchema),
    defaultValues: coupon
      ? {
          code: coupon.code,
          type: coupon.type as any,
          value: Number(coupon.value),
          minOrderAmount: coupon.minOrderAmount ? Number(coupon.minOrderAmount) : null,
          maxDiscountAmount: coupon.maxDiscountAmount ? Number(coupon.maxDiscountAmount) : null,
          usageLimit: coupon.usageLimit ?? null,
          isActive: coupon.isActive,
        }
      : {
          code: "",
          type: "PERCENTAGE",
          value: 10,
          isActive: true,
        },
  });

  const createMutation = trpc.coupons.create.useMutation({
    onSuccess: () => {
      toast.success("Coupon created");
      setOpen(false);
      reset();
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.coupons.update.useMutation({
    onSuccess: () => {
      toast.success("Coupon updated");
      setOpen(false);
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.coupons.delete.useMutation({
    onSuccess: () => {
      toast.success("Coupon deleted");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const onSubmit = (values: FormValues) => {
    const payload = {
      ...values,
      minOrderAmount: values.minOrderAmount ?? undefined,
      maxDiscountAmount: values.maxDiscountAmount ?? undefined,
      usageLimit: values.usageLimit ?? undefined,
    };

    if (mode === "create") {
      createMutation.mutate(payload as any);
    } else if (coupon) {
      updateMutation.mutate({ id: coupon.id, data: payload as any });
    }
  };

  const isPending = isSubmitting || createMutation.isPending || updateMutation.isPending;

  if (mode === "edit") {
    return (
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          onClick={() => {
            if (coupon && confirm(`Delete coupon "${coupon.code}"?`)) {
              deleteMutation.mutate({ id: coupon.id });
            }
          }}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>

        <Dialog open={open} onOpenChange={setOpen}>
          <CouponForm
            watch={watch}
            setValue={setValue}
            register={register}
            errors={errors}
            handleSubmit={handleSubmit}
            onSubmit={onSubmit}
            isPending={isPending}
            mode="edit"
          />
        </Dialog>
      </div>
    );
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} size="sm">
        <Plus className="h-4 w-4 mr-1" /> Create Coupon
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <CouponForm
          watch={watch}
          setValue={setValue}
          register={register}
          errors={errors}
          handleSubmit={handleSubmit}
          onSubmit={onSubmit}
          isPending={isPending}
          mode="create"
        />
      </Dialog>
    </>
  );
}

function CouponForm({ watch, setValue, register, errors, handleSubmit, onSubmit, isPending, mode }: any) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-background rounded-xl border shadow-xl w-full max-w-md p-6">
        <h2 className="text-lg font-semibold mb-4">
          {mode === "create" ? "Create Coupon" : "Edit Coupon"}
        </h2>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Code *</Label>
            <Input
              {...register("code")}
              placeholder="e.g. SUMMER20"
              className="uppercase"
            />
            {errors.code && <p className="text-destructive text-xs">{errors.code.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select
                value={watch("type")}
                onValueChange={(v) => setValue("type", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PERCENTAGE">Percentage</SelectItem>
                  <SelectItem value="FIXED">Fixed Amount</SelectItem>
                  <SelectItem value="FREE_SHIPPING">Free Shipping</SelectItem>
                  <SelectItem value="BUY_X_GET_Y">Buy X Get Y</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Value {watch("type") === "PERCENTAGE" ? "(%)" : watch("type") === "FIXED_AMOUNT" ? "($)" : ""}</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                {...register("value", { valueAsNumber: true })}
                disabled={watch("type") === "FREE_SHIPPING"}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Min Order Amount</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                {...register("minOrderAmount", {
                  valueAsNumber: true,
                  setValueAs: (v: string) => v === "" ? null : Number(v),
                })}
                placeholder="No minimum"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Usage Limit</Label>
              <Input
                type="number"
                min="1"
                {...register("usageLimit", {
                  valueAsNumber: true,
                  setValueAs: (v: string) => v === "" ? null : Number(v),
                })}
                placeholder="Unlimited"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Expires At</Label>
            <Input type="datetime-local" {...register("expiresAt")} />
          </div>

          <div className="flex items-center gap-2">
            <Switch
              id="isActive"
              checked={watch("isActive")}
              onCheckedChange={(v) => setValue("isActive", v)}
            />
            <Label htmlFor="isActive">Active</Label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => {}}>Cancel</Button>
            <Button type="submit" disabled={isPending} loading={isPending}>
              {mode === "create" ? "Create" : "Update"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
