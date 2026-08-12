import { createFileRoute, redirect } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useWebSocket } from "@/hooks/useWebSocket"
import { isLoggedIn } from "@/hooks/useAuth"
import { UsersService } from "@/client"
import { OpenAPI } from "@/client/core/OpenAPI"
import { request as __request } from "@/client/core/request"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { LoadingButton } from "@/components/ui/loading-button"
import { AlertTriangle, Bell, MapPin, Play } from "lucide-react"
import useCustomToast from "@/hooks/useCustomToast"

export const Route = createFileRoute("/_layout/alerts")({
  component: AlertsPage,
  beforeLoad: async () => {
    if (!isLoggedIn()) throw redirect({ to: "/login" })
    const user = await UsersService.readUserMe()
    const ALLOWED = ["HQ_ADMIN", "DG", "RISO", "SISO", "DISO", "GISO"]
    if (!ALLOWED.includes(user.role ?? "")) throw redirect({ to: "/" })
  },
})

type MlAlert = {
  id: string
  category: "HOTSPOT" | "INCIDENT" | "COMMUNITY_TENSION" | "POLICE_OPERATION"
  title: string
  description: string
  parish_id: string | null
  severity_score: number
  is_active: boolean
  created_at: string
}

type WsEntry =
  | { id: string; type: "panic"; agent_id: string; agent_name: string; lat: number; lng: number; ts: Date }
  | { id: string; type: "notification"; message: string; level: string; ts: Date }

const CATEGORY_BADGE: Record<MlAlert["category"], { label: string; color: string }> = {
  HOTSPOT:           { label: "Hotspot",           color: "bg-red-100 text-red-700" },
  INCIDENT:          { label: "Incident",          color: "bg-amber-100 text-amber-700" },
  COMMUNITY_TENSION: { label: "Community Tension", color: "bg-blue-100 text-blue-700" },
  POLICE_OPERATION:  { label: "Police Operation",  color: "bg-gray-100 text-gray-700" },
}

function AlertsPage() {
  const [wsEvents, setWsEvents] = useState<WsEntry[]>([])
  const [categoryFilter, setCategoryFilter] = useState<MlAlert["category"] | "ALL">("ALL")
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  useWebSocket((msg) => {
    const id = crypto.randomUUID()
    if (msg.type === "panic") {
      const { type: _, ...rest } = msg
      setWsEvents((prev) => [{ id, type: "panic", ...rest, ts: new Date() } as WsEntry, ...prev].slice(0, 50))
    } else if (msg.type === "notification") {
      setWsEvents((prev) => [{ id, type: "notification", message: msg.message, level: msg.level, ts: new Date() } as WsEntry, ...prev].slice(0, 50))
    } else if (msg.type === "new_alert") {
      qc.invalidateQueries({ queryKey: ["ml-alerts"] })
    }
  })

  const { data, isLoading } = useQuery({
    queryKey: ["ml-alerts", categoryFilter],
    queryFn: () => __request(OpenAPI, {
      method: "GET",
      url: "/api/v1/alerts/",
      query: { limit: "100", ...(categoryFilter !== "ALL" ? { category: categoryFilter } : {}) },
    }) as Promise<{ data: MlAlert[]; count: number }>,
    refetchInterval: 30_000,
  })

  const runEngine = useMutation({
    mutationFn: () => __request(OpenAPI, { method: "POST", url: "/api/v1/alerts/run-engine" }),
    onSuccess: () => { showSuccessToast("Alert engine ran successfully"); qc.invalidateQueries({ queryKey: ["ml-alerts"] }) },
    onError: () => showErrorToast("Failed to run engine"),
  })

  const alerts = data?.data ?? []

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Alerts & Incidents</h1>
        <LoadingButton variant="outline" loading={runEngine.isPending} onClick={() => runEngine.mutate()}>
          <Play className="h-4 w-4 mr-2" />Run Engine
        </LoadingButton>
      </div>

      {/* Real-time WebSocket events */}
      {wsEvents.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Live Events</h2>
          {wsEvents.slice(0, 5).map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border p-4 flex items-start gap-3 ${a.type === "panic" ? "border-red-500/50 bg-red-500/5" : "bg-card"}`}
            >
              {a.type === "panic" ? (
                <AlertTriangle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
              ) : (
                <Bell className={`h-5 w-5 mt-0.5 shrink-0 ${a.level === "danger" ? "text-red-500" : a.level === "warning" ? "text-amber-500" : "text-blue-500"}`} />
              )}
              <div className="flex-1 min-w-0">
                {a.type === "panic" ? (
                  <>
                    <p className="font-semibold text-red-600">🚨 PANIC ALERT — {a.agent_name}</p>
                    <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3 w-3" />{a.lat.toFixed(5)}, {a.lng.toFixed(5)}
                    </p>
                  </>
                ) : (
                  <p className="text-sm">{a.message}</p>
                )}
              </div>
              <span className="text-xs text-muted-foreground shrink-0">{a.ts.toLocaleTimeString()}</span>
            </div>
          ))}
        </div>
      )}

      {/* ML Alerts table */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide flex-1">ML Categorised Alerts</h2>
          {(["ALL", "HOTSPOT", "INCIDENT", "COMMUNITY_TENSION", "POLICE_OPERATION"] as const).map((cat) => (
            <Button
              key={cat}
              variant={categoryFilter === cat ? "default" : "outline"}
              size="sm"
              onClick={() => setCategoryFilter(cat)}
            >
              {cat === "ALL" ? "All" : CATEGORY_BADGE[cat as MlAlert["category"]]?.label ?? cat}
            </Button>
          ))}
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">Category</th>
                  <th className="text-left px-4 py-2 font-medium">Title</th>
                  <th className="text-left px-4 py-2 font-medium">Severity</th>
                  <th className="text-left px-4 py-2 font-medium">Status</th>
                  <th className="text-left px-4 py-2 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {alerts.map((a) => {
                  const badge = CATEGORY_BADGE[a.category]
                  return (
                    <tr key={a.id} className="border-t hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-2">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${badge.color}`}>{badge.label}</span>
                      </td>
                      <td className="px-4 py-2 font-medium max-w-xs truncate">{a.title}</td>
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.round(a.severity_score * 100)}%` }} />
                          </div>
                          <span className="text-xs text-muted-foreground">{Math.round(a.severity_score * 100)}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-2">
                        <Badge variant={a.is_active ? "default" : "secondary"}>{a.is_active ? "Active" : "Resolved"}</Badge>
                      </td>
                      <td className="px-4 py-2 text-muted-foreground text-xs">
                        {new Date(a.created_at).toLocaleString()}
                      </td>
                    </tr>
                  )
                })}
                {alerts.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No alerts found. Run the engine to generate alerts.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
