"use client";

import { useRouter } from "next/navigation";
import { Button } from "@saas/ui";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { CheckCircle, XCircle, Trash2 } from "lucide-react";

interface Props {
  review: {
    id: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
  };
}

export default function ReviewActions({ review }: Props) {
  const router = useRouter();

  const updateStatus = trpc.reviews.updateStatus.useMutation({
    onSuccess: () => {
      toast.success("Review updated");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteReview = trpc.reviews.delete.useMutation({
    onSuccess: () => {
      toast.success("Review deleted");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <div className="flex items-center gap-1">
      {review.status !== "APPROVED" && (
        <Button
          variant="ghost"
          size="sm"
          className="text-green-600 hover:text-green-700"
          title="Approve"
          onClick={() => updateStatus.mutate({ id: review.id, status: "APPROVED" })}
          disabled={updateStatus.isPending}
        >
          <CheckCircle className="h-4 w-4" />
        </Button>
      )}
      {review.status !== "REJECTED" && (
        <Button
          variant="ghost"
          size="sm"
          className="text-orange-600 hover:text-orange-700"
          title="Reject"
          onClick={() => updateStatus.mutate({ id: review.id, status: "REJECTED" })}
          disabled={updateStatus.isPending}
        >
          <XCircle className="h-4 w-4" />
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="text-destructive hover:text-destructive"
        title="Delete"
        onClick={() => {
          if (confirm("Delete this review?")) {
            deleteReview.mutate({ id: review.id });
          }
        }}
        disabled={deleteReview.isPending}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
