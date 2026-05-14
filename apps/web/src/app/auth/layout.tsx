import { headers } from "next/headers";
import { prisma } from "@saas/db";
import Link from "next/link";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const heads = headers();
  const tenantId = heads.get("x-tenant-id") ?? "";
  const tenantSlug = heads.get("x-tenant-slug") ?? "";

  // Try to load store branding for the login page
  let storeName = "My Store";
  let logo: string | null = null;

  if (tenantId && tenantId !== "__pending__") {
    const store = await prisma.store.findUnique({
      where: { tenantId },
      select: { name: true, logo: true },
    });
    if (store) {
      storeName = store.name;
      logo = store.logo;
    }
  } else if (tenantSlug) {
    const tenant = await prisma.tenant.findUnique({
      where: { slug: tenantSlug },
      include: { store: { select: { name: true, logo: true } } },
    });
    if (tenant?.store) {
      storeName = tenant.store.name;
      logo = tenant.store.logo;
    } else if (tenant) {
      storeName = tenant.name;
    }
  }

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      {/* Minimal header */}
      <header className="h-14 border-b bg-background flex items-center px-6">
        <Link href="/" className="flex items-center gap-2">
          {logo ? (
            <img src={logo} alt={storeName} className="h-7 w-auto object-contain" />
          ) : (
            <span className="font-bold text-lg tracking-tight">{storeName}</span>
          )}
        </Link>
      </header>

      {/* Content */}
      <main className="flex-1 flex items-center justify-center py-12 px-4">
        {children}
      </main>

      {/* Footer */}
      <footer className="py-4 text-center text-xs text-muted-foreground border-t bg-background">
        <Link href="/" className="hover:underline">
          Return to store
        </Link>
        {" · "}
        <span>© {new Date().getFullYear()} {storeName}</span>
      </footer>
    </div>
  );
}
