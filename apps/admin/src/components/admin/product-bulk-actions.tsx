"use client";

import { useState } from "react";
import { Button } from "@saas/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@saas/ui";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export default function ProductBulkActions({ productCount }: { productCount: number }) {
  const [action, setAction] = useState("");
  const [selectedIds] = useState<string[]>([]);

  const bulk = trpc.products.bulkAction.useMutation({
    onSuccess: ({ count }) => {
      toast.success(`${count} products updated`);
    },
    onError: (err) => toast.error(err.message),
  });

  if (productCount === 0) return null;

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-muted-foreground">
        {selectedIds.length > 0 ? `${selectedIds.length} selected` : "Select products for bulk actions"}
      </span>
      {selectedIds.length > 0 && (
        <>
          <Select value={action} onValueChange={setAction}>
            <SelectTrigger className="w-40 h-8">
              <SelectValue placeholder="Bulk action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ACTIVATE">Set Active</SelectItem>
              <SelectItem value="DEACTIVATE">Set Draft</SelectItem>
              <SelectItem value="ARCHIVE">Archive</SelectItem>
              <SelectItem value="DELETE">Delete</SelectItem>
            </SelectContent>
          </Select>
          <Button
            size="sm"
            variant={action === "DELETE" ? "destructive" : "default"}
            disabled={!action || bulk.isPending}
            onClick={() => {
              if (!action) return;
              bulk.mutate({
                productIds: selectedIds,
                action: action as "ACTIVATE" | "DEACTIVATE" | "ARCHIVE" | "DELETE",
              });
            }}
          >
            Apply
          </Button>
        </>
      )}
    </div>
  );
}
