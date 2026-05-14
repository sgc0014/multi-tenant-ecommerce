"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Package, ShoppingCart, Users, Tag, Settings,
  BarChart3, Globe, Megaphone, Star, Truck, ExternalLink,
} from "lucide-react";
import { cn } from "@saas/ui";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  roles?: string[];
}

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Products", href: "/admin/products", icon: Package },
  { label: "Orders", href: "/admin/orders", icon: ShoppingCart },
  { label: "Customers", href: "/admin/customers", icon: Users },
  { label: "Coupons", href: "/admin/coupons", icon: Tag },
  { label: "Reviews", href: "/admin/reviews", icon: Star },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3, roles: ["OWNER", "ADMIN"] },
  { label: "Shipping", href: "/admin/shipping", icon: Truck },
  { label: "Announcements", href: "/admin/announcements", icon: Megaphone },
  { label: "Domains", href: "/admin/domains", icon: Globe, roles: ["OWNER"] },
  { label: "Settings", href: "/admin/settings", icon: Settings, roles: ["OWNER", "ADMIN"] },
];

export default function AdminSidebar({
  userRole,
  tenantSlug,
}: {
  userRole: string;
  tenantSlug: string;
}) {
  const pathname = usePathname();

  const visibleItems = navItems.filter(
    (item) => !item.roles || item.roles.includes(userRole)
  );

  return (
    <aside className="w-60 bg-background border-r flex flex-col h-full flex-shrink-0">
      {/* Logo */}
      <div className="h-16 flex items-center px-6 border-b">
        <Link href="/admin" className="font-bold text-lg tracking-tight">
          Admin
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-3">
        <ul className="space-y-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Storefront link */}
      <div className="p-3 border-t">
        <a
          href={`https://${tenantSlug}.yoursaas.com`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground hover:text-foreground rounded-md hover:bg-muted"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          View Storefront
        </a>
      </div>
    </aside>
  );
}
