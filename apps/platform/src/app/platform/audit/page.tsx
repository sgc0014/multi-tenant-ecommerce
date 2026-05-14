import { prisma } from "@saas/db";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@saas/ui";
import { Badge } from "@saas/ui";
import { formatDate } from "@saas/ui";

const actionColors: Record<string, "default" | "destructive" | "warning" | "info" | "success"> = {
  CREATE: "success",
  UPDATE: "info",
  DELETE: "destructive",
  SUSPEND: "destructive",
  RESTORE: "success",
  LOGIN: "default",
  IMPERSONATE: "warning",
  ORDER_REFUND: "warning",
};

export default async function AuditLogPage() {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      platformAdmin: { select: { email: true, name: true } },
    },
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Audit Log</h1>
      <div className="rounded-xl border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Action</TableHead>
              <TableHead>Entity</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Tenant</TableHead>
              <TableHead>When</TableHead>
              <TableHead>IP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => (
              <TableRow key={log.id}>
                <TableCell>
                  <Badge variant={actionColors[log.action] ?? "default"}>
                    {log.action}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm">
                  <span className="font-medium">{log.entityType}</span>
                  {log.entityId && (
                    <span className="text-muted-foreground text-xs ml-1">
                      ({log.entityId.slice(-8)})
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {log.platformAdmin?.email ?? log.userId ?? "system"}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground font-mono">
                  {log.tenantId?.slice(-8) ?? "—"}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {formatDate(log.createdAt, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {log.ipAddress ?? "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
