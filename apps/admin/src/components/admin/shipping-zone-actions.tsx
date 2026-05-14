"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Label, Switch } from "@saas/ui";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

const zoneSchema = z.object({
  name: z.string().min(1),
  countries: z.string(), // comma-separated ISO codes
  rates: z.array(
    z.object({
      name: z.string().min(1),
      price: z.number().min(0),
      estimatedDays: z.number().int().min(0).optional(),
      isFreeShipping: z.boolean().default(false),
      freeShippingThreshold: z.number().min(0).optional().nullable(),
    })
  ).default([]),
});

type FormValues = z.infer<typeof zoneSchema>;

interface Props {
  mode: "create" | "delete";
  zoneId?: string;
  zoneName?: string;
}

export default function ShippingZoneActions({ mode, zoneId, zoneName }: Props) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(zoneSchema),
    defaultValues: { name: "", countries: "", rates: [] },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "rates" });

  const createMutation = trpc.store.createShippingZone.useMutation({
    onSuccess: () => {
      toast.success("Shipping zone created");
      setOpen(false);
      reset();
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.store.deleteShippingZone.useMutation({
    onSuccess: () => {
      toast.success("Shipping zone deleted");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const onSubmit = (values: FormValues) => {
    const countries = values.countries
      .split(",")
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);

    createMutation.mutate({
      name: values.name,
      countries,
      rates: values.rates.map((r) => ({
        ...r,
        freeShippingThreshold: r.freeShippingThreshold ?? undefined,
      })),
    });
  };

  if (mode === "delete") {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="text-destructive hover:text-destructive"
        onClick={() => {
          if (confirm(`Delete zone "${zoneName}"?`)) {
            deleteMutation.mutate({ id: zoneId! });
          }
        }}
        disabled={deleteMutation.isPending}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    );
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4 mr-1" /> Add Zone
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-background rounded-xl border shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <h2 className="text-lg font-semibold mb-4">New Shipping Zone</h2>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Zone Name *</Label>
                <Input {...register("name")} placeholder="e.g. United States" />
              </div>

              <div className="space-y-1.5">
                <Label>Countries (comma-separated ISO codes)</Label>
                <Input {...register("countries")} placeholder="e.g. US, CA, MX" />
                <p className="text-xs text-muted-foreground">
                  Leave empty to match all countries not covered by other zones.
                </p>
              </div>

              {/* Rates */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Shipping Rates</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      append({
                        name: "",
                        price: 0,
                        isFreeShipping: false,
                        freeShippingThreshold: null,
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add Rate
                  </Button>
                </div>

                {fields.map((field, idx) => (
                  <div key={field.id} className="border rounded-lg p-3 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium">Rate {idx + 1}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive h-6 px-2"
                        onClick={() => remove(idx)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Name *</Label>
                        <Input
                          {...register(`rates.${idx}.name`)}
                          placeholder="Standard Shipping"
                          className="h-8"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Price ($)</Label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          {...register(`rates.${idx}.price`, { valueAsNumber: true })}
                          className="h-8"
                          disabled={watch(`rates.${idx}.isFreeShipping`)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Est. Days</Label>
                        <Input
                          type="number"
                          min="0"
                          {...register(`rates.${idx}.estimatedDays`, { valueAsNumber: true })}
                          className="h-8"
                          placeholder="3"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Free over ($)</Label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          {...register(`rates.${idx}.freeShippingThreshold`, {
                            valueAsNumber: true,
                            setValueAs: (v: string) => v === "" ? null : Number(v),
                          })}
                          className="h-8"
                          placeholder="50"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Switch
                        id={`free-${idx}`}
                        checked={watch(`rates.${idx}.isFreeShipping`)}
                        onCheckedChange={(v) => setValue(`rates.${idx}.isFreeShipping`, v)}
                      />
                      <Label htmlFor={`free-${idx}`} className="text-xs">Always free</Label>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => { setOpen(false); reset(); }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting || createMutation.isPending} loading={createMutation.isPending}>
                  Create Zone
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
