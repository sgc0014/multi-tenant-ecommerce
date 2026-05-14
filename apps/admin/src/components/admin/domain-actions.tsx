"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Label } from "@saas/ui";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Plus, Trash2, RefreshCw, Star } from "lucide-react";

interface Props {
  mode?: "add" | "manage";
  domainId?: string;
  status?: string;
  isPrimary?: boolean;
  canAdd: boolean;
}

export default function DomainActions({
  mode = "add",
  domainId,
  status,
  isPrimary,
  canAdd,
}: Props) {
  const [open, setOpen] = useState(false);
  const [domain, setDomain] = useState("");
  const router = useRouter();

  const addMutation = trpc.store.addDomain.useMutation({
    onSuccess: () => {
      toast.success("Domain added. Add the DNS TXT record to verify it.");
      setOpen(false);
      setDomain("");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const verifyMutation = trpc.store.verifyDomain.useMutation({
    onSuccess: () => {
      toast.success("Domain verified successfully!");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const setPrimaryMutation = trpc.store.setPrimaryDomain.useMutation({
    onSuccess: () => {
      toast.success("Primary domain updated.");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.store.deleteDomain.useMutation({
    onSuccess: () => {
      toast.success("Domain removed.");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  if (mode === "manage" && domainId) {
    return (
      <div className="flex items-center gap-1">
        {status === "PENDING" && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => verifyMutation.mutate({ id: domainId })}
            disabled={verifyMutation.isPending}
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1 ${verifyMutation.isPending ? "animate-spin" : ""}`} />
            Verify
          </Button>
        )}
        {status === "VERIFIED" && !isPrimary && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPrimaryMutation.mutate({ id: domainId })}
            disabled={setPrimaryMutation.isPending}
          >
            <Star className="h-3.5 w-3.5 mr-1" />
            Set Primary
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          onClick={() => {
            if (confirm("Remove this domain?")) {
              deleteMutation.mutate({ id: domainId });
            }
          }}
          disabled={deleteMutation.isPending}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <>
      <Button
        size="sm"
        onClick={() => setOpen(true)}
        disabled={!canAdd}
        title={!canAdd ? "Upgrade your plan to add custom domains" : undefined}
      >
        <Plus className="h-4 w-4 mr-1" /> Add Domain
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-background rounded-xl border shadow-xl w-full max-w-sm p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold">Add Custom Domain</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Enter the domain you want to use for your storefront.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label>Domain</Label>
              <Input
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="shop.yourbrand.com"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter" && domain) {
                    addMutation.mutate({ domain });
                  }
                }}
              />
              <p className="text-xs text-muted-foreground">
                Enter just the domain name, e.g. <code>shop.example.com</code>
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => { setOpen(false); setDomain(""); }}
              >
                Cancel
              </Button>
              <Button
                onClick={() => addMutation.mutate({ domain })}
                disabled={!domain || addMutation.isPending}
                loading={addMutation.isPending}
              >
                Add Domain
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
