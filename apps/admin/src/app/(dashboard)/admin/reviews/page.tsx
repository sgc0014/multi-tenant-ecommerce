import { Metadata } from "next";
import { prisma } from "@saas/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  formatDate, Badge,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@saas/ui";
import ReviewActions from "@/components/admin/review-actions";
import { Star } from "lucide-react";

export const metadata: Metadata = { title: "Reviews" };

const STATUS_FILTER_LABELS = {
  all: "All",
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
} as const;

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/auth/login");

  const statusFilter = searchParams.status as "PENDING" | "APPROVED" | "REJECTED" | undefined;
  const tenantId = session.user.tenantId;

  const [reviews, stats] = await Promise.all([
    prisma.review.findMany({
      where: {
        tenantId,
        ...(statusFilter ? { status: statusFilter } : {}),
      },
      include: {
        product: { select: { id: true, name: true, slug: true } },
        customer: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    Promise.all([
      prisma.review.count({ where: { tenantId, status: "PENDING" } }),
      prisma.review.count({ where: { tenantId, status: "APPROVED" } }),
      prisma.review.count({ where: { tenantId, status: "REJECTED" } }),
    ]),
  ]);

  const [pendingCount, approvedCount, rejectedCount] = stats;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Reviews</h1>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border bg-card p-4">
          <div className="text-muted-foreground text-sm mb-1">Pending</div>
          <p className="text-2xl font-bold text-warning">{pendingCount}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-muted-foreground text-sm mb-1">Approved</div>
          <p className="text-2xl font-bold text-green-600">{approvedCount}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <div className="text-muted-foreground text-sm mb-1">Rejected</div>
          <p className="text-2xl font-bold text-destructive">{rejectedCount}</p>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 border-b">
        {Object.entries(STATUS_FILTER_LABELS).map(([key, label]) => (
          <Link
            key={key}
            href={key === "all" ? "/admin/reviews" : `/admin/reviews?status=${key}`}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
              (key === "all" && !statusFilter) || statusFilter === key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {/* Table */}
      <div className="rounded-xl border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Rating</TableHead>
              <TableHead>Review</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Date</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {reviews.map((review) => (
              <TableRow key={review.id}>
                <TableCell>
                  <Link
                    href={`/admin/products/${review.productId}`}
                    className="font-medium hover:underline text-sm"
                  >
                    {review.product.name}
                  </Link>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {review.customer
                    ? `${review.customer.firstName} ${review.customer.lastName}`
                    : review.guestName ?? "Guest"}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < review.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-muted-foreground"
                        }`}
                      />
                    ))}
                  </div>
                </TableCell>
                <TableCell className="max-w-xs">
                  {review.title && (
                    <p className="font-medium text-sm">{review.title}</p>
                  )}
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {review.body}
                  </p>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={
                      review.status === "APPROVED"
                        ? "success"
                        : review.status === "REJECTED"
                        ? "destructive"
                        : "warning"
                    }
                  >
                    {review.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground text-xs">
                  {formatDate(review.createdAt)}
                </TableCell>
                <TableCell>
                  <ReviewActions review={{ id: review.id, status: review.status as any }} />
                </TableCell>
              </TableRow>
            ))}
            {reviews.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                  No reviews {statusFilter ? `with status "${statusFilter}"` : "yet"}.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
