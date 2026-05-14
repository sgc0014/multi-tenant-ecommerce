import { headers } from "next/headers";
import { getServerTRPC } from "@/lib/trpc-server";
import StorefrontNav from "@/components/storefront/nav";
import StorefrontFooter from "@/components/storefront/footer";
import AnnouncementBar from "@/components/storefront/announcement-bar";
import CartDrawer from "@/components/storefront/cart-drawer";
import { prisma } from "@saas/db";

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? "";
  const tenantSlug = heads.get("x-tenant-slug") ?? "";

  // Resolve real tenantId if pending (cache miss in middleware)
  let resolvedTenantId = tenantId;
  if (tenantId === "__pending__" && tenantSlug) {
    const tenant = await prisma.tenant.findUnique({
      where: { slug: tenantSlug },
      select: { id: true, status: true },
    });
    if (!tenant || tenant.status !== "ACTIVE") {
      return <div className="flex min-h-screen items-center justify-center">Store not found</div>;
    }
    resolvedTenantId = tenant.id;
  }

  if (!resolvedTenantId) {
    return <div className="flex min-h-screen items-center justify-center">Store not found</div>;
  }

  const [store, theme, announcement, categories] = await Promise.all([
    prisma.store.findUnique({ where: { tenantId: resolvedTenantId } }),
    prisma.storeTheme.findUnique({ where: { tenantId: resolvedTenantId } }),
    prisma.announcement.findFirst({
      where: { tenantId: resolvedTenantId, isActive: true },
    }),
    prisma.category.findMany({
      where: { tenantId: resolvedTenantId, isActive: true, parentId: null },
      orderBy: { sortOrder: "asc" },
      take: 10,
    }),
  ]);

  // Build CSS variables from tenant theme
  const themeVars = theme
    ? {
        "--tenant-primary": theme.primaryColor,
        "--tenant-bg": theme.backgroundColor,
        "--tenant-text": theme.textColor,
        "--tenant-radius": theme.borderRadius,
      }
    : {};

  const themeStyle = Object.entries(themeVars)
    .map(([k, v]) => `${k}: ${v}`)
    .join("; ");

  return (
    <div style={{ fontFamily: theme?.fontFamily ?? "Inter" }}>
      {announcement && <AnnouncementBar announcement={announcement} />}
      <StorefrontNav store={store} categories={categories} />
      <main style={themeStyle ? { cssText: themeStyle } as React.CSSProperties : undefined}>
        {children}
      </main>
      <CartDrawer />
      <StorefrontFooter store={store} />
      {theme?.customCss && (
        <style dangerouslySetInnerHTML={{ __html: theme.customCss }} />
      )}
    </div>
  );
}
