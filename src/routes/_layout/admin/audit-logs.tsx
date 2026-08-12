import { createFileRoute } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { AuditService } from "@/client"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export const Route = createFileRoute("/_layout/admin/audit-logs")({ component: AuditLogsPage })

const ENTITY_TYPES = ["report", "task", "user", "beneficiary", "disbursement"]

function AuditLogsPage() {
  const [entityType, setEntityType] = useState("ALL")

  const { data, isLoading } = useQuery({
    queryKey: ["audit-logs", entityType],
    queryFn: () => AuditService.listAuditLogs({
      limit: 200,
      entityType: entityType !== "ALL" ? entityType : undefined,
    }),
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Audit Logs</h1>
        <Select value={entityType} onValueChange={setEntityType}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Types</SelectItem>
            {ENTITY_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Time</th>
              <th className="text-left px-4 py-2 font-medium">Action</th>
              <th className="text-left px-4 py-2 font-medium">Entity</th>
              <th className="text-left px-4 py-2 font-medium">Detail</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">Loading…</td></tr>
            )}
            {data?.data.map((log) => (
              <tr key={log.id} className="border-t hover:bg-muted/30">
                <td className="px-4 py-2 text-xs text-muted-foreground whitespace-nowrap">
                  {new Date(log.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-2 font-mono text-xs">{log.action}</td>
                <td className="px-4 py-2 text-xs text-muted-foreground">
                  {log.entity_type} <span className="font-mono">{log.entity_id.slice(0, 8)}…</span>
                </td>
                <td className="px-4 py-2 text-xs text-muted-foreground">{log.detail ?? "—"}</td>
              </tr>
            ))}
            {!isLoading && (data?.data.length ?? 0) === 0 && (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">No audit logs found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">{data?.count ?? 0} total entries</p>
    </div>
  )
}
