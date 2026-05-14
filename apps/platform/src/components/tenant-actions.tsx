"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@saas/ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@saas/ui";
import { MoreHorizontal, ShieldOff, ShieldCheck, Trash2, Eye } from "lucide-react";

interface TenantActionsProps {
  tenantId: string;
  currentStatus: string;
}

export default function TenantActions({ tenantId, currentStatus }: TenantActionsProps) {
  const [isPending, startTransition] = useTransition();

  const handleAction = async (action: "suspend" | "activate" | "delete") => {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/platform/tenants/${tenantId}/${action}`, {
          method: "PATCH",
        });
        if (!res.ok) throw new Error("Action failed");

        toast.success(`Tenant ${action}d`);
      } catch {
        toast.error("Action failed");
      }
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <a href={`/platform/tenants/${tenantId}`}>
            <Eye className="mr-2 h-4 w-4" />
            View Details
          </a>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {currentStatus === "ACTIVE" ? (
          <DropdownMenuItem
            onClick={() => handleAction("suspend")}
            className="text-destructive focus:text-destructive"
            disabled={isPending}
          >
            <ShieldOff className="mr-2 h-4 w-4" />
            Suspend
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            onClick={() => handleAction("activate")}
            disabled={isPending}
          >
            <ShieldCheck className="mr-2 h-4 w-4" />
            Activate
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => handleAction("delete")}
          className="text-destructive focus:text-destructive"
          disabled={isPending}
        >
          <Trash2 className="mr-2 h-4 w-4" />
          Soft Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
