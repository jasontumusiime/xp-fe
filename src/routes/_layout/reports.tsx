import { createFileRoute, redirect } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { ReportsService, UsersService, type ReportStatus, type ReportUpdate } from "@/client"
import { isLoggedIn } from "@/hooks/useAuth"
import { DataTable } from "@/components/Common/DataTable"
import type { ColumnDef } from "@tanstack/react-table"
import type { ReportPublic } from "@/client"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { LoadingButton } from "@/components/ui/loading-button"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"
import { Settings2 } from "lucide-react"

export const Route = createFileRoute("/_layout/reports")({
  component: ReportsPage,
  beforeLoad: async () => {
    if (!isLoggedIn()) throw redirect({ to: "/login" })
    const user = await UsersService.readUserMe()
    const ALLOWED = ["HQ_ADMIN", "DG", "RISO", "SISO", "DISO", "GISO"]
    if (!ALLOWED.includes(user.role ?? "")) throw redirect({ to: "/" })
  },
})

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  SUBMITTED: "bg-blue-100 text-blue-700",
  REVIEW: "bg-amber-100 text-amber-700",
  ESCALATED: "bg-red-100 text-red-700",
  CLOSED: "bg-green-100 text-green-700",
}

const STATUSES: ReportStatus[] = ["DRAFT", "SUBMITTED", "REVIEW", "ESCALATED", "CLOSED"]

const API_URL = import.meta.env.VITE_API_URL ?? ""

/** Handles both relative paths (/media/...) and legacy absolute URLs */
function mediaUrl(url: string): string {
  return url.startsWith("http") ? url : `${API_URL}${url}`
}

function ReportsPage() {
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [statusFilter, setStatusFilter] = useState<ReportStatus | "ALL">("ALL")
  const [selected, setSelected] = useState<ReportPublic | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ["reports", statusFilter],
    queryFn: () => ReportsService.listReports({
      limit: 200,
      status: statusFilter === "ALL" ? undefined : statusFilter,
    }),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: ReportUpdate }) =>
      ReportsService.updateReport({ reportId: id, requestBody: body }),
    onSuccess: () => {
      showSuccessToast("Report updated")
      setSelected(null)
      qc.invalidateQueries({ queryKey: ["reports"] })
    },
    onError: handleError.bind(showErrorToast),
  })

  const { data: usersData } = useQuery({
    queryKey: ["users-lookup"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
  })
  const userMap = new Map((usersData?.data ?? []).map((u) => [u.id, u.full_name ?? u.email]))

  const columns: ColumnDef<ReportPublic>[] = [
    { accessorKey: "title", header: "Title" },
    {
      id: "agent",
      header: "Agent",
      cell: ({ row }) => (
        <span className="text-sm">{userMap.get(row.original.submitted_by) ?? "—"}</span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[row.original.status]}`}>
          {row.original.status}
        </span>
      ),
    },
    {
      id: "evidence",
      header: "Evidence",
      cell: ({ row }) => {
        const r = row.original
        const icons = [
          r.photo_url && "📷",
          r.video_url && "🎬",
          r.voice_url && "🎙️",
          r.document_url && "📄",
        ].filter(Boolean)
        return icons.length ? <span className="text-sm">{icons.join(" ")}</span> : <span className="text-muted-foreground text-xs">—</span>
      },
    },
    {
      id: "location",
      header: "Coordinates",
      cell: ({ row }) => {
        const { latitude: lat, longitude: lng } = row.original
        return lat != null && lng != null
          ? <span className="text-xs font-mono text-muted-foreground">{lat.toFixed(4)}, {lng.toFixed(4)}</span>
          : <span className="text-muted-foreground text-xs">—</span>
      },
    },
    {
      accessorKey: "created_at",
      header: "Date & Time",
      cell: ({ row }) => row.original.created_at
        ? new Date(row.original.created_at).toLocaleString()
        : "—",
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={() => setSelected(row.original)}>
          <Settings2 className="h-4 w-4" />
        </Button>
      ),
    },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Reports</h1>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as ReportStatus | "ALL")}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Statuses</SelectItem>
            {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : (
        <DataTable columns={columns} data={data?.data ?? []} />
      )}

      {/* Status update dialog */}
      {selected && (
        <Dialog open onOpenChange={() => setSelected(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader><DialogTitle>{selected.title}</DialogTitle></DialogHeader>
            <div className="space-y-4 py-2">

              {/* Evidence attachments */}
              <div className="space-y-2">
                <p className="text-sm font-medium">Evidence</p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {/* Photo */}
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">📷 Photo</span>
                    {selected.photo_url ? (
                      <>
                        <img
                          src={mediaUrl(selected.photo_url)}
                          alt="Photo evidence"
                          className="w-full max-h-40 object-cover rounded-md border"
                          onError={(e) => {
                            e.currentTarget.style.display = "none"
                            ;(e.currentTarget.nextElementSibling as HTMLElement | null)?.removeAttribute("hidden")
                          }}
                        />
                        <a hidden href={mediaUrl(selected.photo_url)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline text-xs">
                          View Photo
                        </a>
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground italic">Not provided</p>
                    )}
                  </div>

                  {/* Video */}
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">🎬 Video</span>
                    {selected.video_url ? (
                      <a href={mediaUrl(selected.video_url)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline text-xs block">
                        Download Video
                      </a>
                    ) : (
                      <p className="text-xs text-muted-foreground italic">Not provided</p>
                    )}
                  </div>

                  {/* Voice */}
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">🎙️ Voice</span>
                    {selected.voice_url ? (
                      <audio controls src={mediaUrl(selected.voice_url)} className="w-full h-8" />
                    ) : (
                      <p className="text-xs text-muted-foreground italic">Not provided</p>
                    )}
                  </div>

                  {/* Document */}
                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">📄 Document</span>
                    {selected.document_url ? (
                      <a href={mediaUrl(selected.document_url)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline text-xs block">
                        Download Document
                      </a>
                    ) : (
                      <p className="text-xs text-muted-foreground italic">Not provided</p>
                    )}
                  </div>
                </div>
              </div>

              <p className="text-sm text-muted-foreground">Update lifecycle status:</p>
              <div className="flex flex-wrap gap-2">
                {STATUSES.map((s) => (
                  <LoadingButton
                    key={s}
                    size="sm"
                    variant={selected.status === s ? "default" : "outline"}
                    loading={updateMutation.isPending}
                    onClick={() => updateMutation.mutate({ id: selected.id, body: { status: s } })}
                  >
                    {s}
                  </LoadingButton>
                ))}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
