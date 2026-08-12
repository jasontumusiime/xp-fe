import { createFileRoute, Link } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { RefreshCw, Search, ClipboardList } from "lucide-react"
import { PdmService, GeographicalService } from "@/client"
import { OpenAPI } from "@/client/core/OpenAPI"
import { request as __request } from "@/client/core/request"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LoadingButton } from "@/components/ui/loading-button"
import useCustomToast from "@/hooks/useCustomToast"
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts"
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet"
import L from "leaflet"

// District centroid lookup (lat, lng)
const DISTRICT_CENTROIDS: Record<string, [number, number]> = {
  "Kampala": [0.3476, 32.5825], "Wakiso": [0.36, 32.48], "Mukono": [0.35, 32.75],
  "Gulu": [2.775, 32.3], "Lira": [2.25, 32.9], "Arua": [3.05, 30.9],
  "Mbarara": [0.6, 30.65], "Mbale": [1.08, 34.18], "Jinja": [0.44, 33.2],
  "Masaka": [-0.33, 31.74], "Soroti": [1.71, 33.61], "Fort Portal": [0.67, 30.27],
  "Kabale": [-1.25, 30.0], "Hoima": [1.43, 31.35], "Tororo": [0.7, 34.18],
  "Iganga": [0.61, 33.47], "Mityana": [0.4, 32.03], "Masindi": [1.68, 31.72],
  "Kasese": [0.18, 30.08], "Bushenyi": [-0.5, 30.2],
}

const reportDivIcon = L.divIcon({
  className: "",
  html: `<div style="width:14px;height:14px;border-radius:50%;background:#3B82F6;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.45)"></div>`,
  iconSize: [14, 14], iconAnchor: [7, 7], popupAnchor: [0, -9],
})
const taskDivIcon = L.divIcon({
  className: "",
  html: `<div style="width:14px;height:14px;border-radius:50%;background:#F97316;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.45)"></div>`,
  iconSize: [14, 14], iconAnchor: [7, 7], popupAnchor: [0, -9],
})

export const Route = createFileRoute("/_layout/pdm/")({
  component: PdmOverview,
})

type SyncedBeneficiary = {
  id: string; district: string | null; parish: string | null; program_type: string | null
  sub_county: string | null; full_name?: string | null
}
type SyncedDisbursement = { id: string; amount: number; currency: string; disbursement_date: string | null; status: string; verification_status: string; beneficiary_id: string }
type PdmReport = { id: string; title: string; latitude: number | null; longitude: number | null; program_type: string | null; status: string; created_at: string | null }
type PdmTask = { id: string; title: string; status: string; pdm_beneficiary_id: string | null; geographical_id: string | null }

const TASK_STATUS_STYLE: Record<string, string> = {
  "In Progress": "bg-blue-100 text-blue-700",
  "Pending":     "bg-amber-100 text-amber-700",
  "Completed":   "bg-green-100 text-green-700",
  "Flagged":     "bg-red-100 text-red-700",
}

function fmt(n: number): string {
  if (n >= 1_000_000_000) return `UGX ${(n / 1_000_000_000).toFixed(2)}B`
  if (n >= 1_000_000) return `UGX ${(n / 1_000_000).toFixed(1)}M`
  return `UGX ${n.toLocaleString()}`
}

function pct(part: number, total: number) {
  return total > 0 ? ((part / total) * 100).toFixed(1) : "0.0"
}

function PdmOverview() {
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [districtId, setDistrictId] = useState("")
  const [parishId, setParishId] = useState("")
  const [programType, setProgramType] = useState("")
  const [search, setSearch] = useState("")

  const { data: districts } = useQuery({
    queryKey: ["geo-districts-all"],
    queryFn: () => GeographicalService.listDistricts({}),
  })

  const { data: parishes } = useQuery({
    queryKey: ["geo-parishes", districtId],
    queryFn: () => GeographicalService.listParishes({ subcountyId: districtId || undefined }),
  })

  const { data: syncedBens } = useQuery({
    queryKey: ["synced-bens-overview"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/pdm/sync/beneficiaries", query: { limit: "500" } }) as Promise<{ data: SyncedBeneficiary[]; count: number }>,
  })

  const { data: syncedDisbs } = useQuery({
    queryKey: ["synced-disbs-overview"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/pdm/sync/disbursements", query: { limit: "500" } }) as Promise<{ data: SyncedDisbursement[]; count: number }>,
  })

  const { data: localBens } = useQuery({
    queryKey: ["beneficiaries"],
    queryFn: () => PdmService.listBeneficiaries({ limit: 500 }),
  })

  const { data: tasks } = useQuery({
    queryKey: ["tasks-pdm"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/tasks/", query: { limit: "10", pdm_only: "true" } }) as Promise<{ data: PdmTask[] }>,
  })

  const { data: pdmReports } = useQuery({
    queryKey: ["pdm-reports-map"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/reports/", query: { program_type: "PDM", limit: "200" } }) as Promise<{ data: PdmReport[] }>,
    staleTime: 60_000,
  })

  const { data: allPdmTasks } = useQuery({
    queryKey: ["pdm-tasks-map"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/tasks/", query: { pdm_only: "true", limit: "200" } }) as Promise<{ data: PdmTask[] }>,
    staleTime: 60_000,
  })

  const syncMutation = useMutation({
    mutationFn: () => __request(OpenAPI, { method: "POST", url: "/api/v1/pdm/sync/" }),
    onSuccess: () => {
      showSuccessToast("PDM data synced successfully")
      qc.invalidateQueries({ queryKey: ["synced-bens-overview"] })
      qc.invalidateQueries({ queryKey: ["synced-disbs-overview"] })
      qc.invalidateQueries({ queryKey: ["beneficiaries"] })
    },
    onError: () => showErrorToast("Sync failed"),
  })

  const allBens = syncedBens?.data ?? []
  const allDisbs = syncedDisbs?.data ?? []
  const localBensData = localBens?.data ?? []

  // Apply filters (reserved for future scoped queries)
  void allBens.filter((b) => {
    if (districtId && districts?.data.find((d) => d.id === districtId)?.name !== b.district) return false
    if (parishId && parishes?.data.find((p) => p.id === parishId)?.name !== b.parish) return false
    if (programType && b.program_type !== programType) return false
    return true
  })

  const totalBens = syncedBens?.count ?? 0
  const totalDisbursed = allDisbs.filter((d) => d.status === "DISBURSED").reduce((s, d) => s + d.amount, 0)

  const verified = allDisbs.filter((d) => d.verification_status === "CONFIRMED").length
  const pending  = allDisbs.filter((d) => d.verification_status === "UNVERIFIED").length
  const flagged  = allDisbs.filter((d) => d.verification_status === "DISPUTED").length
  const localTotal = allDisbs.length

  // Donut data
  const donutData = [
    { name: "Confirmed", value: verified, color: "#22C55E" },
    { name: "Unverified", value: pending,  color: "#F59E0B" },
    { name: "Disputed",  value: flagged,  color: "#EF4444" },
  ]

  // Disbursements over time — group by month
  const monthlyMap = new Map<string, number>()
  allDisbs.filter((d) => d.status === "DISBURSED" && d.disbursement_date).forEach((d) => {
    const month = d.disbursement_date!.slice(0, 7)
    monthlyMap.set(month, (monthlyMap.get(month) ?? 0) + d.amount)
  })
  const disbOverTime = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, amount]) => ({
      month: new Date(month + "-01").toLocaleString("default", { month: "short" }),
      amount: Math.round(amount / 1_000_000_000 * 100) / 100,
    }))

  // Top districts
  const districtMap = new Map<string, { verified: number; pending: number; flagged: number }>()
  allDisbs.forEach((d) => {
    const ben = (localBensData as any[]).find((b: any) => b.id === d.beneficiary_id)
    const district = ben?.district ?? (d as any).district ?? "Unknown"
    if (!districtMap.has(district)) districtMap.set(district, { verified: 0, pending: 0, flagged: 0 })
    const entry = districtMap.get(district)!
    if (d.verification_status === "CONFIRMED") entry.verified++
    else if (d.verification_status === "UNVERIFIED") entry.pending++
    else if (d.verification_status === "DISPUTED") entry.flagged++
  })
  const topDistricts = Array.from(districtMap.entries())
    .map(([name, v]) => ({ name, ...v, total: v.verified + v.pending + v.flagged }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)

  // Program types for filter
  const programTypes = Array.from(new Set(allBens.map((b) => b.program_type).filter(Boolean))) as string[]

  // Recent tasks — map status to display label
  const statusLabel = (s: string) => {
    if (s === "IN_PROGRESS") return "In Progress"
    if (s === "COMPLETED") return "Completed"
    if (s === "PENDING") return "Pending"
    return s
  }

  // Build map markers
  const benById = new Map((syncedBens?.data ?? []).map((b) => [b.id, b]))
  const reportMapMarkers = (pdmReports?.data ?? []).filter((r) => r.latitude != null && r.longitude != null)
  const taskMapMarkers = (allPdmTasks?.data ?? []).flatMap((t) => {
    const district = t.pdm_beneficiary_id ? (benById.get(t.pdm_beneficiary_id)?.district ?? null) : null
    if (!district) return []
    const centroid = DISTRICT_CENTROIDS[district]
    if (!centroid) return []
    return [{ ...t, lat: centroid[0] + (Math.random() - 0.5) * 0.05, lng: centroid[1] + (Math.random() - 0.5) * 0.05, district }]
  })

  return (
    <div className="space-y-5">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <Select value={districtId} onValueChange={(v) => { setDistrictId(v === "_all" ? "" : v); setParishId("") }}>
          <SelectTrigger className="w-36 bg-white h-9"><SelectValue placeholder="All Districts" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Districts</SelectItem>
            {districts?.data.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={parishId} onValueChange={(v) => setParishId(v === "_all" ? "" : v)}>
          <SelectTrigger className="w-36 bg-white h-9"><SelectValue placeholder="All Parishes" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Parishes</SelectItem>
            {parishes?.data.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={programType} onValueChange={(v) => setProgramType(v === "_all" ? "" : v)}>
          <SelectTrigger className="w-40 bg-white h-9"><SelectValue placeholder="All Program Types" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Program Types</SelectItem>
            {programTypes.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
          </SelectContent>
        </Select>

        <LoadingButton
          size="sm"
          loading={syncMutation.isPending}
          onClick={() => syncMutation.mutate()}
          className="bg-green-600 hover:bg-green-700 text-white h-9"
        >
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Sync PDM Data
        </LoadingButton>

        <div className="flex items-center gap-2 bg-white border border-input rounded-md px-3 h-9 ml-auto">
          <Search size={14} className="text-gray-400 shrink-0" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search beneficiary..."
            className="border-0 p-0 h-auto text-sm focus-visible:ring-0 w-44"
          />
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs text-gray-500">Total Beneficiaries</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{totalBens.toLocaleString()}</p>
          <p className="text-xs text-gray-400 mt-1">Synced</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs text-gray-500">Total Disbursements</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{fmt(totalDisbursed)}</p>
          <p className="text-xs text-gray-400 mt-1">This FY</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs text-gray-500">Confirmed</p>
          <p className="text-3xl font-bold text-green-600 mt-1">{verified.toLocaleString()}</p>
          <p className="text-xs text-green-500 mt-1">({pct(verified, localTotal)}%)</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs text-gray-500">Unverified</p>
          <p className="text-3xl font-bold text-red-500 mt-1">{pending.toLocaleString()}</p>
          <p className="text-xs text-red-400 mt-1">({pct(pending, localTotal)}%)</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs text-gray-500">Disputed</p>
          <p className="text-3xl font-bold text-amber-500 mt-1">{flagged.toLocaleString()}</p>
          <p className="text-xs text-amber-400 mt-1">({pct(flagged, localTotal)}%)</p>
        </div>
      </div>

      {/* Row 2 — Verification Status donut + Disbursements Over Time */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <h2 className="font-semibold text-gray-800 mb-4">Verification Status</h2>
          {localTotal === 0 ? (
            <p className="text-sm text-gray-400">No local beneficiary data yet.</p>
          ) : (
            <div className="flex items-center gap-6">
              <div className="relative shrink-0">
                <PieChart width={140} height={140}>
                  <Pie data={donutData} dataKey="value" cx="50%" cy="50%" innerRadius={42} outerRadius={64} paddingAngle={2}>
                    {donutData.map((d, i) => <Cell key={i} fill={d.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                </PieChart>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-base font-bold text-gray-800">{pct(verified, localTotal)}%</span>
                  <span className="text-[10px] text-gray-400">Confirmed</span>
                </div>
              </div>
              <div className="space-y-2">
                {donutData.map((d) => (
                  <div key={d.name} className="flex items-center gap-2 text-sm">
                    <span className="h-3 w-3 rounded-full shrink-0" style={{ background: d.color }} />
                    <span className="text-gray-600 w-16">{d.name}</span>
                    <span className="font-semibold text-gray-800">{d.value.toLocaleString()}</span>
                    <span className="text-gray-400 text-xs">({pct(d.value, localTotal)}%)</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <h2 className="font-semibold text-gray-800 mb-4">Disbursements Over Time (UGX)</h2>
          {disbOverTime.length === 0 ? (
            <p className="text-sm text-gray-400">No disbursement data yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={disbOverTime}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}B`} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} formatter={(v: number) => [`${v}B UGX`, "Disbursed"]} />
                <Line type="monotone" dataKey="amount" stroke="#3B82F6" strokeWidth={2.5} dot={{ r: 4, fill: "#3B82F6" }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Row 3 — Map (2/3) + Recent Tasks & Top Districts (1/3) */}
      <div className="grid grid-cols-3 gap-5 items-start">
        {/* Map — 2/3 */}
        <div className="col-span-2 bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="font-semibold text-gray-800">PDM Activity Map</h2>
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-blue-500 inline-block" />
                PDM Reports
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-orange-500 inline-block" />
                Verification Tasks
              </span>
            </div>
          </div>
          <div style={{ height: 420 }}>
            <MapContainer center={[1.3733, 32.2903]} zoom={7} style={{ height: "100%", width: "100%" }}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {reportMapMarkers.map((r) => (
                <Marker key={r.id} position={[r.latitude!, r.longitude!]} icon={reportDivIcon}>
                  <Popup>
                    <div className="text-sm space-y-0.5">
                      <p className="font-semibold">{r.title}</p>
                      <p className="text-xs text-blue-600">PDM Report · {r.status}</p>
                      <p className="text-gray-400 text-xs">{r.created_at ? new Date(r.created_at).toLocaleDateString() : ""}</p>
                    </div>
                  </Popup>
                </Marker>
              ))}
              {taskMapMarkers.map((t) => (
                <Marker key={t.id} position={[t.lat, t.lng]} icon={taskDivIcon}>
                  <Popup>
                    <div className="text-sm space-y-0.5">
                      <p className="font-semibold">{t.title}</p>
                      <p className="text-xs text-orange-600">Verification Task · {t.status.replace("_", " ")}</p>
                      <p className="text-gray-400 text-xs">{t.district}</p>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
        </div>

        {/* Right panel — 1/3 */}
        <div className="col-span-1 space-y-5">
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-800">Recent Verification Tasks</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {(tasks?.data ?? []).slice(0, 5).length === 0 && (
                <p className="px-5 py-4 text-sm text-gray-400">No tasks yet.</p>
              )}
              {(tasks?.data ?? []).slice(0, 5).map((t) => {
                const label = statusLabel(t.status)
                return (
                  <div key={t.id} className="flex items-center gap-3 px-5 py-3">
                    <ClipboardList size={16} className="text-gray-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{t.title}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${TASK_STATUS_STYLE[label] ?? "bg-gray-100 text-gray-600"}`}>
                      {label}
                    </span>
                  </div>
                )
              })}
            </div>
            <div className="px-5 py-3">
              <Link to="/tasks" className="text-xs text-blue-500 hover:underline">View All Tasks →</Link>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-800">Top Districts</h2>
            </div>
            <div className="px-5 pt-3">
              <div className="grid grid-cols-4 text-xs text-gray-400 font-medium pb-2 border-b border-gray-100">
                <span className="col-span-2">District</span>
                <span className="text-center text-green-600">✓</span>
                <span className="text-center text-amber-500">⏳</span>
              </div>
              {topDistricts.length === 0 && <p className="text-sm text-gray-400 py-3">No data yet.</p>}
              {topDistricts.map((d) => (
                <div key={d.name} className="grid grid-cols-4 items-center py-2 border-b border-gray-50 last:border-0 text-sm">
                  <span className="col-span-2 text-gray-700 font-medium truncate">{d.name}</span>
                  <span className="text-center text-green-600 font-semibold">{d.verified}</span>
                  <span className="text-center text-amber-500 font-semibold">{d.pending}</span>
                </div>
              ))}
            </div>
            <div className="px-5 py-3">
              <Link to="/pdm/verifications" className="text-xs text-blue-500 hover:underline">View Full Report →</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
