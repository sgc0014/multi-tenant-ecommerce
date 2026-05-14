import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import AdminSidebar from "@/components/admin/sidebar";
import AdminHeader from "@/components/admin/header";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/auth/login");
  }

  // Must be OWNER, ADMIN, or STAFF
  if (!["OWNER", "ADMIN", "STAFF"].includes(session.user.role)) {
    redirect("/auth/unauthorized");
  }

  return (
    <div className="flex h-screen bg-muted/20">
      <AdminSidebar userRole={session.user.role} tenantSlug={session.user.tenantSlug} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <AdminHeader user={session.user} />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
