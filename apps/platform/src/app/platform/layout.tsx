import Link from "next/link";
import { LayoutDashboard, Building2, CreditCard, FileText, Shield, Settings } from "lucide-react";

const nav = [
  { href: "/platform", label: "Overview", icon: LayoutDashboard },
  { href: "/platform/tenants", label: "Tenants", icon: Building2 },
  { href: "/platform/billing", label: "Billing", icon: CreditCard },
  { href: "/platform/audit", label: "Audit Log", icon: FileText },
  { href: "/platform/settings", label: "Settings", icon: Settings },
];

export default function PlatformLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen">
      <aside className="w-56 border-r bg-background flex flex-col">
        <div className="h-16 flex items-center px-6 border-b">
          <span className="font-bold text-lg flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Platform
          </span>
        </div>
        <nav className="flex-1 py-4 px-3">
          <ul className="space-y-1">
            {nav.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="flex items-center gap-3 px-3 py-2 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-muted"
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
      <main className="flex-1 overflow-y-auto p-6">{children}</main>
    </div>
  );
}
