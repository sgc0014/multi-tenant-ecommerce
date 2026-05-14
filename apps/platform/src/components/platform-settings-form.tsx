"use client";

import { useState } from "react";
import { Button, Input, Label, Switch } from "@saas/ui";
import { toast } from "sonner";
import { Save, Plus, Pencil, Shield, CreditCard } from "lucide-react";

interface Plan {
  id: string;
  name: string;
  displayName: string;
  price: { toString(): string };
  yearlyPrice: { toString(): string } | null;
  maxProducts: number;
  maxOrders: number;
  maxStaff: number;
  customDomain: boolean;
  analyticsAccess: boolean;
  apiAccess: boolean;
  emailMarketing: boolean;
  prioritySupport: boolean;
  customTheme: boolean;
  abandonedCart: boolean;
}

interface Props {
  plans: Plan[];
  adminCount: number;
}

export default function PlatformSettingsForm({ plans, adminCount }: Props) {
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [saving, setSaving] = useState(false);

  // New admin invite form
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [addingAdmin, setAddingAdmin] = useState(false);

  const handleSavePlan = async () => {
    if (!editingPlan) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/platform/plans/${editingPlan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: editingPlan.displayName,
          price: parseFloat(editingPlan.price.toString()),
          maxProducts: editingPlan.maxProducts,
          maxOrders: editingPlan.maxOrders,
          maxStaff: editingPlan.maxStaff,
          customDomain: editingPlan.customDomain,
          analyticsAccess: editingPlan.analyticsAccess,
          apiAccess: editingPlan.apiAccess,
          emailMarketing: editingPlan.emailMarketing,
          prioritySupport: editingPlan.prioritySupport,
          customTheme: editingPlan.customTheme,
          abandonedCart: editingPlan.abandonedCart,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      toast.success("Plan updated");
      setEditingPlan(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update plan");
    } finally {
      setSaving(false);
    }
  };

  const handleAddAdmin = async () => {
    if (!newAdminEmail || !newAdminPassword) return;
    setAddingAdmin(true);
    try {
      const res = await fetch("/api/platform/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newAdminEmail,
          name: newAdminName || undefined,
          password: newAdminPassword,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      toast.success("Platform admin created");
      setNewAdminEmail("");
      setNewAdminName("");
      setNewAdminPassword("");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to create admin");
    } finally {
      setAddingAdmin(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Plans */}
      <div className="rounded-xl border bg-background">
        <div className="p-4 border-b flex items-center gap-2">
          <CreditCard className="h-4 w-4" />
          <h2 className="font-semibold">Subscription Plans</h2>
        </div>
        <div className="divide-y">
          {plans.map((plan) => (
            <div key={plan.id} className="p-4">
              {editingPlan?.id === plan.id ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Display Name</Label>
                      <Input
                        value={editingPlan.displayName}
                        onChange={(e) =>
                          setEditingPlan({ ...editingPlan, displayName: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Monthly Price (USD)</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editingPlan.price.toString()}
                        onChange={(e) =>
                          setEditingPlan({ ...editingPlan, price: { toString: () => e.target.value } })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Max Products (-1 = unlimited)</Label>
                      <Input
                        type="number"
                        value={editingPlan.maxProducts}
                        onChange={(e) =>
                          setEditingPlan({ ...editingPlan, maxProducts: parseInt(e.target.value) || 0 })
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Max Staff</Label>
                      <Input
                        type="number"
                        value={editingPlan.maxStaff}
                        onChange={(e) =>
                          setEditingPlan({ ...editingPlan, maxStaff: parseInt(e.target.value) || 1 })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        { key: "customDomain", label: "Custom Domain" },
                        { key: "analyticsAccess", label: "Analytics" },
                        { key: "apiAccess", label: "API Access" },
                        { key: "emailMarketing", label: "Email Marketing" },
                        { key: "prioritySupport", label: "Priority Support" },
                        { key: "customTheme", label: "Custom Theme" },
                        { key: "abandonedCart", label: "Abandoned Cart" },
                      ] as { key: keyof Plan; label: string }[]
                    ).map(({ key, label }) => (
                      <div key={key as string} className="flex items-center gap-2">
                        <Switch
                          id={`${plan.id}-${key as string}`}
                          checked={editingPlan[key] as boolean}
                          onCheckedChange={(v) =>
                            setEditingPlan({ ...editingPlan, [key]: v })
                          }
                        />
                        <Label htmlFor={`${plan.id}-${key as string}`}>{label}</Label>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <Button onClick={handleSavePlan} disabled={saving} size="sm">
                      <Save className="h-3.5 w-3.5 mr-1" />
                      Save Changes
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingPlan(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{plan.displayName}</p>
                    <p className="text-sm text-muted-foreground">
                      ${Number(plan.price).toFixed(2)}/mo ·{" "}
                      {plan.maxProducts === -1 ? "Unlimited" : plan.maxProducts} products ·{" "}
                      {plan.maxStaff} staff
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {plan.customDomain && (
                        <span className="text-xs bg-muted px-2 py-0.5 rounded-full">Custom Domain</span>
                      )}
                      {plan.analyticsAccess && (
                        <span className="text-xs bg-muted px-2 py-0.5 rounded-full">Analytics</span>
                      )}
                      {plan.apiAccess && (
                        <span className="text-xs bg-muted px-2 py-0.5 rounded-full">API</span>
                      )}
                      {plan.emailMarketing && (
                        <span className="text-xs bg-muted px-2 py-0.5 rounded-full">Email Marketing</span>
                      )}
                      {plan.prioritySupport && (
                        <span className="text-xs bg-muted px-2 py-0.5 rounded-full">Priority Support</span>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setEditingPlan(plan)}
                  >
                    <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Platform Admins */}
      <div className="rounded-xl border bg-background">
        <div className="p-4 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            <h2 className="font-semibold">Platform Admins</h2>
          </div>
          <span className="text-sm text-muted-foreground">{adminCount} total</span>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-sm text-muted-foreground">
            Add a new platform administrator. They will have full access to the platform dashboard.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Email *</Label>
              <Input
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="admin@platform.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                placeholder="Full name"
              />
            </div>
            <div className="space-y-1.5 col-span-2 sm:col-span-1">
              <Label>Temporary Password *</Label>
              <Input
                type="password"
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                placeholder="Min 8 characters"
              />
            </div>
          </div>
          <Button
            onClick={handleAddAdmin}
            disabled={!newAdminEmail || !newAdminPassword || addingAdmin}
            size="sm"
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Add Platform Admin
          </Button>
        </div>
      </div>

      {/* Platform Environment Info */}
      <div className="rounded-xl border bg-background p-4 space-y-3">
        <h2 className="font-semibold">Environment</h2>
        <div className="grid grid-cols-2 gap-3 text-sm">
          {[
            { label: "Node Environment", value: process.env.NODE_ENV ?? "unknown" },
            { label: "App Version", value: process.env.NEXT_PUBLIC_APP_VERSION ?? "1.0.0" },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">{label}</span>
              <span className="font-mono text-sm">{value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
