import { Metadata } from "next";
import { prisma } from "@saas/db";
import PlatformSettingsForm from "@/components/platform-settings-form";

export const metadata: Metadata = { title: "Platform Settings" };

export default async function PlatformSettingsPage() {
  const [plans, adminCount] = await Promise.all([
    prisma.plan.findMany({ orderBy: { price: "asc" } }),
    prisma.platformAdmin.count(),
  ]);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Platform Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Configure global platform behaviour, plans, and limits.
        </p>
      </div>

      <PlatformSettingsForm plans={plans} adminCount={adminCount} />
    </div>
  );
}
