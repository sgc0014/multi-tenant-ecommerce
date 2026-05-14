"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { updateStoreSchema, updateThemeSchema, updateSettingsSchema } from "@saas/validators";
import { z } from "zod";
import { Button, Card, CardContent, CardHeader, CardTitle, CardDescription } from "@saas/ui";
import { Input, Label, Textarea, Switch } from "@saas/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@saas/ui";
import { ExternalLink, CheckCircle, XCircle } from "lucide-react";

export default function SettingsPage() {
  const utils = trpc.useUtils();

  const { data: storeInfo, isLoading } = trpc.store.settings.useQuery();
  const stripeStatus = trpc.store.stripeStatus.useQuery();
  const stripeOnboard = trpc.store.stripeConnectOnboard.useMutation({
    onSuccess: ({ url }) => { window.location.href = url; },
    onError: (err) => toast.error(err.message),
  });

  const { register: regStore, handleSubmit: hsStore } = useForm<z.infer<typeof updateStoreSchema>>({
    resolver: zodResolver(updateStoreSchema),
    values: {
      name: storeInfo?.store?.name ?? "",
      description: storeInfo?.store?.description ?? undefined,
      email: storeInfo?.store?.email ?? undefined,
      phone: storeInfo?.store?.phone ?? undefined,
      currency: storeInfo?.store?.currency ?? "USD",
      timezone: storeInfo?.store?.timezone ?? "UTC",
    },
  });

  const updateStore = trpc.store.updateStore.useMutation({
    onSuccess: () => {
      toast.success("Store updated");
      utils.store.settings.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const { register: regTheme, handleSubmit: hsTheme } = useForm<z.infer<typeof updateThemeSchema>>({
    resolver: zodResolver(updateThemeSchema),
    values: {
      primaryColor: storeInfo?.theme?.primaryColor ?? "#000000",
      backgroundColor: storeInfo?.theme?.backgroundColor ?? "#ffffff",
      textColor: storeInfo?.theme?.textColor ?? "#111827",
      heroBannerTitle: storeInfo?.theme?.heroBannerTitle ?? "",
      heroBannerSubtitle: storeInfo?.theme?.heroBannerSubtitle ?? "",
      heroBannerCta: storeInfo?.theme?.heroBannerCta ?? "",
      heroBannerCtaUrl: storeInfo?.theme?.heroBannerCtaUrl ?? "",
    },
  });

  const updateTheme = trpc.store.updateTheme.useMutation({
    onSuccess: () => { toast.success("Theme updated"); utils.store.settings.invalidate(); },
    onError: (err) => toast.error(err.message),
  });

  const { register: regSettings, handleSubmit: hsSettings, watch: watchSettings, setValue: setSettingsVal } =
    useForm<z.infer<typeof updateSettingsSchema>>({
      resolver: zodResolver(updateSettingsSchema),
      values: {
        guestCheckout: storeInfo?.settings?.guestCheckout ?? true,
        inventoryTracking: storeInfo?.settings?.inventoryTracking ?? true,
        lowStockThreshold: storeInfo?.settings?.lowStockThreshold ?? 5,
        orderConfirmationEmail: storeInfo?.settings?.orderConfirmationEmail ?? true,
        shippingNotification: storeInfo?.settings?.shippingNotification ?? true,
        refundNotification: storeInfo?.settings?.refundNotification ?? true,
        lowStockAlert: storeInfo?.settings?.lowStockAlert ?? true,
      },
    });

  const updateSettings = trpc.store.updateSettings.useMutation({
    onSuccess: () => { toast.success("Settings saved"); },
    onError: (err) => toast.error(err.message),
  });

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-3xl">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-40 rounded-xl border bg-muted animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-bold">Settings</h1>

      <Tabs defaultValue="store">
        <TabsList className="mb-4">
          <TabsTrigger value="store">Store</TabsTrigger>
          <TabsTrigger value="theme">Theme</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>

        {/* Store info */}
        <TabsContent value="store">
          <Card>
            <CardHeader>
              <CardTitle>Store Information</CardTitle>
              <CardDescription>Basic details about your store</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={hsStore((data) => updateStore.mutate(data))} className="space-y-4">
                <div>
                  <Label>Store Name</Label>
                  <Input {...regStore("name")} className="mt-1" />
                </div>
                <div>
                  <Label>Description</Label>
                  <Textarea {...regStore("description")} rows={3} className="mt-1" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Email</Label>
                    <Input type="email" {...regStore("email")} className="mt-1" />
                  </div>
                  <div>
                    <Label>Phone</Label>
                    <Input type="tel" {...regStore("phone")} className="mt-1" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Currency</Label>
                    <Input {...regStore("currency")} maxLength={3} className="mt-1 uppercase" placeholder="USD" />
                  </div>
                  <div>
                    <Label>Timezone</Label>
                    <Input {...regStore("timezone")} className="mt-1" placeholder="UTC" />
                  </div>
                </div>
                <Button type="submit" loading={updateStore.isPending}>Save Changes</Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Theme */}
        <TabsContent value="theme">
          <Card>
            <CardHeader>
              <CardTitle>Storefront Theme</CardTitle>
              <CardDescription>Customize your store&apos;s appearance</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={hsTheme((data) => updateTheme.mutate(data))} className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  {(["primaryColor", "backgroundColor", "textColor"] as const).map((field) => (
                    <div key={field}>
                      <Label>{field.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}</Label>
                      <div className="flex items-center gap-2 mt-1">
                        <input type="color" {...regTheme(field)} className="h-8 w-8 rounded cursor-pointer" />
                        <Input {...regTheme(field)} className="flex-1 h-8 text-xs font-mono" />
                      </div>
                    </div>
                  ))}
                </div>
                <div>
                  <Label>Hero Banner Title</Label>
                  <Input {...regTheme("heroBannerTitle")} className="mt-1" placeholder="Welcome to our store" />
                </div>
                <div>
                  <Label>Hero Banner Subtitle</Label>
                  <Input {...regTheme("heroBannerSubtitle")} className="mt-1" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>CTA Button Text</Label>
                    <Input {...regTheme("heroBannerCta")} className="mt-1" placeholder="Shop Now" />
                  </div>
                  <div>
                    <Label>CTA URL</Label>
                    <Input {...regTheme("heroBannerCtaUrl")} className="mt-1" placeholder="/products" />
                  </div>
                </div>
                <Button type="submit" loading={updateTheme.isPending}>Save Theme</Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Payments — Stripe Connect */}
        <TabsContent value="payments">
          <Card>
            <CardHeader>
              <CardTitle>Stripe Connect</CardTitle>
              <CardDescription>Connect your Stripe account to accept payments</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {stripeStatus.data?.stripeOnboarded ? (
                <div className="flex items-center gap-3 p-4 rounded-lg border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-900">
                  <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
                  <div>
                    <p className="font-medium text-green-800 dark:text-green-200">Stripe account connected</p>
                    <p className="text-xs text-green-700 dark:text-green-300 mt-0.5">
                      Account ID: <span className="font-mono">{stripeStatus.data.stripeAccountId}</span>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 p-4 rounded-lg border bg-muted/50">
                  <XCircle className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="font-medium">Stripe not connected</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Connect Stripe to accept credit card payments from customers.
                    </p>
                  </div>
                </div>
              )}
              <Button
                onClick={() => stripeOnboard.mutate()}
                loading={stripeOnboard.isPending}
                variant={stripeStatus.data?.stripeOnboarded ? "outline" : "default"}
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                {stripeStatus.data?.stripeOnboarded ? "Manage Stripe Account" : "Connect Stripe"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications */}
        <TabsContent value="notifications">
          <Card>
            <CardHeader>
              <CardTitle>Store Settings & Notifications</CardTitle>
              <CardDescription>Configure checkout behaviour and email notifications</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={hsSettings((data) => updateSettings.mutate(data))} className="space-y-6">
                <div className="space-y-3">
                  <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Checkout</p>
                  {(
                    [
                      { key: "guestCheckout" as const, label: "Guest Checkout", desc: "Allow customers to order without an account" },
                      { key: "inventoryTracking" as const, label: "Track Inventory", desc: "Warn when products are low or out of stock" },
                    ]
                  ).map(({ key, label, desc }) => (
                    <div key={key} className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-medium">{label}</p>
                        <p className="text-xs text-muted-foreground">{desc}</p>
                      </div>
                      <Switch
                        checked={watchSettings(key) ?? false}
                        onCheckedChange={(v) => setSettingsVal(key, v)}
                      />
                    </div>
                  ))}
                  <div className="flex items-center gap-3">
                    <Label className="text-sm">Low stock threshold</Label>
                    <Input
                      type="number"
                      min={0}
                      max={9999}
                      className="w-24 h-8"
                      {...regSettings("lowStockThreshold", { valueAsNumber: true })}
                    />
                    <span className="text-xs text-muted-foreground">units</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Email Notifications</p>
                  {(
                    [
                      { key: "orderConfirmationEmail" as const, label: "Order Confirmation", desc: "Sent to customers when an order is placed" },
                      { key: "shippingNotification" as const, label: "Shipping Notification", desc: "Sent when an order ships" },
                      { key: "refundNotification" as const, label: "Refund Notification", desc: "Sent when a refund is issued" },
                      { key: "lowStockAlert" as const, label: "Low Stock Alert", desc: "Sent to you when inventory runs low" },
                    ]
                  ).map(({ key, label, desc }) => (
                    <div key={key} className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-medium">{label}</p>
                        <p className="text-xs text-muted-foreground">{desc}</p>
                      </div>
                      <Switch
                        checked={watchSettings(key) ?? false}
                        onCheckedChange={(v) => setSettingsVal(key, v)}
                      />
                    </div>
                  ))}
                </div>

                <Button type="submit" loading={updateSettings.isPending}>Save Settings</Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
