import { Metadata } from "next";
import { prisma } from "@saas/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { formatDate, Badge } from "@saas/ui";
import AnnouncementActions from "@/components/admin/announcement-actions";

export const metadata: Metadata = { title: "Announcements" };

export default async function AnnouncementsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/auth/login");

  const announcements = await prisma.announcement.findMany({
    where: { tenantId: session.user.tenantId },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Announcements</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Banner messages shown to customers on your storefront.
          </p>
        </div>
        <AnnouncementActions mode="create" />
      </div>

      {announcements.length === 0 ? (
        <div className="border rounded-xl p-12 text-center">
          <p className="text-muted-foreground mb-4">No announcements yet.</p>
          <AnnouncementActions mode="create" />
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((ann) => (
            <div key={ann.id} className="border rounded-xl overflow-hidden">
              {/* Preview banner */}
              <div
                className="px-4 py-2.5 text-sm font-medium text-center"
                style={{
                  backgroundColor: ann.bgColor ?? "#000000",
                  color: ann.textColor ?? "#ffffff",
                }}
              >
                {ann.message}
                {ann.linkUrl && ann.linkText && (
                  <span className="ml-2 underline">{ann.linkText}</span>
                )}
              </div>

              {/* Meta */}
              <div className="px-4 py-3 bg-card flex items-center justify-between">
                <div className="flex items-center gap-3 text-sm">
                  <Badge variant={ann.isActive ? "success" : "default"}>
                    {ann.isActive ? "Active" : "Inactive"}
                  </Badge>
                  {ann.startsAt && (
                    <span className="text-muted-foreground text-xs">
                      From {formatDate(ann.startsAt)}
                    </span>
                  )}
                  {ann.endsAt && (
                    <span className="text-muted-foreground text-xs">
                      Until {formatDate(ann.endsAt)}
                    </span>
                  )}
                  <span className="text-muted-foreground text-xs">
                    Created {formatDate(ann.createdAt)}
                  </span>
                </div>
                <AnnouncementActions
                  mode="delete"
                  announcementId={ann.id}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
