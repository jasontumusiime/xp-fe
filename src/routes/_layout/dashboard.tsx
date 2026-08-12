import { createFileRoute, redirect, Link } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useState, lazy, Suspense } from "react"
import { isLoggedIn } from "@/hooks/useAuth"
import useAuth from "@/hooks/useAuth"
import { OpenAPI } from "@/client/core/OpenAPI"
import { request as __request } from "@/client/core/request"
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell,
} from "recharts"
import { useGpsContext } from "@/hooks/useGpsContext"
import { AlertTriangle, Clock, TrendingUp, TrendingDown, Filter } from "lucide-react"
import { GeographicalService, CategoriesService } from "@/client"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import type { MlAlert } from "@/components/AgentMap"

const AgentMap = lazy(() => import("@/components/AgentMap"))

export const Route = createFileRoute("/_layout/dashboard")({
  component: IntelligenceDashboard,
  beforeLoad: () => {
    if (!isLoggedIn()) throw redirect({ to: "/login" })
  },
})

type RecentAlert = { id: string; title: string; status: string; subcategory: string; location: string; created_at: string | null }
type TopDistrict = { district: string; count: number; change: number | null }

type DashboardStats = {
  total_reports: number
  total_reports_change: number | null
  reports_by_status: Record<string, number>
  reports_by_status_change: Record<string, number | null>
  total_tasks: number
  pending_tasks: number
  agents_online: number
  agents_online_change: number | null
  reports_over_time: { day: string; count: number }[]
  reports_by_category: { name: string; count: number }[]
  recent_alerts: RecentAlert[]
  top_districts: TopDistrict[]
}

const AnalyticsService = {
  getDashboard: (params?: { region_id?: string; sector_id?: string; district_id?: string; parish_id?: string; category_id?: string; date_from?: string; date_to?: string }) => {
    const query: Record<string, string> = {}
    if (params?.region_id) query.region_id = params.region_id
    if (params?.sector_id) query.sector_id = params.sector_id
    if (params?.district_id) query.district_id = params.district_id
    if (params?.parish_id) query.parish_id = params.parish_id
    if (params?.category_id) query.category_id = params.category_id
    if (params?.date_from) query.date_from = params.date_from
    if (params?.date_to) query.date_to = params.date_to
    return __request(OpenAPI, { method: "GET", url: "/api/v1/analytics/dashboard", query }) as Promise<DashboardStats>
  },
}

const PIE_COLORS = ["#3B82F6", "#22C55E", "#F59E0B", "#EF4444", "#8B5CF6", "#06B6D4", "#F97316"]

function ChangeBadge({ value }: { value: number | null | undefined }) {
  if (value == null) return null
  const up = value >= 0
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${up ? "text-green-600" : "text-red-500"}`}>
      {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {Math.abs(value)}%
    </span>
  )
}

function KpiCard({ label, value, sub, valueColor = "text-gray-900", change }: {
  label: string; value: string | number; sub?: string; valueColor?: string; change?: number | null
}) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
      <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">{label}</p>
      <div className="flex items-end justify-between mt-1">
        <p className={`text-3xl font-bold ${valueColor}`}>{value}</p>
        <ChangeBadge value={change} />
      </div>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  )
}

function CategoryLegend({ data, total }: { data: { name: string; count: number }[]; total: number }) {
  return (
    <div className="flex flex-col justify-center gap-2 min-w-0">
      {data.map((d, i) => {
        const pct = total > 0 ? Math.round((d.count / total) * 100) : 0
        return (
          <div key={d.name} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
            <span className="text-gray-600 truncate flex-1">{d.name}</span>
            <span className="font-semibold text-gray-800 shrink-0">{pct}%</span>
          </div>
        )
      })}
    </div>
  )
}

function AlertKpiCards() {
  const { data } = useQuery({
    queryKey: ["alerts-map"],  // reuse AgentMap's cache — no second request
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/alerts/", query: { is_active: "true", limit: "100" } }) as Promise<{ data: MlAlert[]; count: number }>,
    staleTime: 120_000,
  })
  const alerts = data?.data ?? []
  const counts = alerts.reduce((acc, a) => { acc[a.category] = (acc[a.category] ?? 0) + 1; return acc }, {} as Record<string, number>)
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="rounded-xl border bg-red-50 border-red-200 p-4 flex items-center gap-3">
        <span className="text-2xl">🔴</span>
        <div><p className="text-xs text-muted-foreground">Hotspots</p><p className="text-xl font-bold text-red-600">{counts["HOTSPOT"] ?? 0}</p></div>
      </div>
      <div className="rounded-xl border bg-amber-50 border-amber-200 p-4 flex items-center gap-3">
        <span className="text-2xl">🟡</span>
        <div><p className="text-xs text-muted-foreground">Incidents</p><p className="text-xl font-bold text-amber-600">{counts["INCIDENT"] ?? 0}</p></div>
      </div>
      <div className="rounded-xl border bg-blue-50 border-blue-200 p-4 flex items-center gap-3">
        <span className="text-2xl">🔵</span>
        <div><p className="text-xs text-muted-foreground">Community Tensions</p><p className="text-xl font-bold text-blue-600">{counts["COMMUNITY_TENSION"] ?? 0}</p></div>
      </div>
      <div className="rounded-xl border bg-gray-50 border-gray-200 p-4 flex items-center gap-3">
        <span className="text-2xl">⚫</span>
        <div><p className="text-xs text-muted-foreground">Police Operations</p><p className="text-xl font-bold text-gray-600">{counts["POLICE_OPERATION"] ?? 0}</p></div>
      </div>
    </div>
  )
}

function IntelligenceDashboard() {
  const today = new Date()
  const weekAgo = new Date(today)
  weekAgo.setDate(today.getDate() - 7)
  const fmt = (d: Date) => d.toISOString().slice(0, 10)

  const [regionId, setRegionId] = useState("")
  const [sectorId, setSectorId] = useState("")
  const [districtId, setDistrictId] = useState("")
  const [parishId, setParishId] = useState("")
  const [categoryId, setCategoryId] = useState("")
  const [dateFrom, setDateFrom] = useState(fmt(weekAgo))
  const [dateTo, setDateTo] = useState(fmt(today))

  const { data: regions } = useQuery({ queryKey: ["geo-regions"], queryFn: () => GeographicalService.listRegions() })
  const { data: sectors } = useQuery({ queryKey: ["geo-sectors", regionId], queryFn: () => GeographicalService.listSectors({ regionId: regionId || undefined }) })
  const { data: districts } = useQuery({ queryKey: ["geo-districts", sectorId], queryFn: () => GeographicalService.listDistricts({ sectorId: sectorId || undefined }) })
  const { data: allDistricts } = useQuery({ queryKey: ["geo-districts-all"], queryFn: () => GeographicalService.listDistricts({}) })
  const { data: allParishes } = useQuery({ queryKey: ["geo-parishes-all"], queryFn: () => GeographicalService.listParishes({}), enabled: false })
  const { data: parishes } = useQuery({ queryKey: ["geo-parishes", districtId], queryFn: () => GeographicalService.listParishes({ subcountyId: districtId || undefined }) })
  const { data: categories } = useQuery({ queryKey: ["categories"], queryFn: () => CategoriesService.listCategories() })

  const { data: stats, isLoading, isError } = useQuery({
    queryKey: ["analytics-dashboard", regionId, sectorId, districtId, parishId, categoryId, dateFrom, dateTo],
    queryFn: () => AnalyticsService.getDashboard({
      region_id: regionId || undefined,
      sector_id: sectorId || undefined,
      district_id: districtId || undefined,
      parish_id: parishId || undefined,
      category_id: categoryId || undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    }),
    refetchInterval: 120_000,
    retry: 2,
  })

  const { positions: gpsPositions } = useGpsContext()
  const { user } = useAuth()

  // Resolve the current user's jurisdiction name for map auto-zoom on login
  const userGeoId = user?.geographical_id ?? null
  const userJurisdictionName = (() => {
    if (!userGeoId) return ""
    const foundParish = allParishes?.data.find((p) => p.id === userGeoId)
    if (foundParish) {
      // For GISO: use parish name directly
      return foundParish.name
    }
    const foundDistrict = allDistricts?.data.find((d) => d.id === userGeoId)
    if (foundDistrict) return foundDistrict.name
    const foundSector = sectors?.data.find((s: { id: string; name: string }) => s.id === userGeoId)
    if (foundSector) return foundSector.name
    return regions?.data.find((r) => r.id === userGeoId)?.name ?? ""
  })()
  const selectedParish = parishId ? parishes?.data.find((p) => p.id === parishId) : undefined
  const parishDistrictName = selectedParish?.name

  const mapLocationName =
    (parishId && parishDistrictName) ||
    (districtId && districts?.data.find((d) => d.id === districtId)?.name) ||
    (sectorId && sectors?.data.find((s: { id: string; name: string }) => s.id === sectorId)?.name) ||
    (regionId && regions?.data.find((r) => r.id === regionId)?.name) ||
    userJurisdictionName ||
    ""

  if (isLoading) return (
    <div className="flex items-center justify-center h-64">
      <div className="text-center space-y-2">
        <div className="h-8 w-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-gray-400">Loading dashboard…</p>
      </div>
    </div>
  )
  if (isError) return (
    <div className="flex items-center justify-center h-64">
      <div className="text-center space-y-1">
        <p className="text-red-500 font-medium">Analytics service unavailable</p>
        <p className="text-sm text-gray-400">Please check the backend connection.</p>
      </div>
    </div>
  )

  const byStatus = stats?.reports_by_status ?? {}
  const byStatusChange = stats?.reports_by_status_change ?? {}
  const overTime = stats?.reports_over_time ?? []
  const byCategory = stats?.reports_by_category ?? []
  const recentAlerts = stats?.recent_alerts ?? []
  const topDistricts = stats?.top_districts ?? []
  const catTotal = byCategory.reduce((s, d) => s + d.count, 0)

  const role = user?.role ?? null
  const showRegion  = role === "HQ_ADMIN" || role === "DG"
  const showSector  = showRegion || role === "RISO"
  const showDistrict = showSector || role === "SISO"
  const showParish  = showDistrict || role === "DISO"

  return (
    <div className="space-y-5">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        {showRegion && (
          <Select value={regionId} onValueChange={(v) => { setRegionId(v === "_all" ? "" : v); setSectorId(""); setDistrictId(""); setParishId("") }}>
            <SelectTrigger className="w-40 bg-white"><SelectValue placeholder="All Regions" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">All Regions</SelectItem>
              {regions?.data.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        {showSector && (
          <Select value={sectorId} onValueChange={(v) => { setSectorId(v === "_all" ? "" : v); setDistrictId(""); setParishId("") }}>
            <SelectTrigger className="w-40 bg-white"><SelectValue placeholder="All Sectors" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">All Sectors</SelectItem>
              {sectors?.data.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        {showDistrict && (
          <Select value={districtId} onValueChange={(v) => { setDistrictId(v === "_all" ? "" : v); setParishId("") }}>
            <SelectTrigger className="w-40 bg-white"><SelectValue placeholder="All Districts" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">All Districts</SelectItem>
              {districts?.data.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        {showParish && (
          <Select value={parishId} onValueChange={(v) => setParishId(v === "_all" ? "" : v)}>
            <SelectTrigger className="w-40 bg-white"><SelectValue placeholder="All Sub-Counties" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="_all">All Sub-Counties</SelectItem>
              {parishes?.data.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}

        <Select value={categoryId} onValueChange={(v) => setCategoryId(v === "_all" ? "" : v)}>
          <SelectTrigger className="w-44 bg-white"><SelectValue placeholder="All Categories" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Categories</SelectItem>
            {categories?.data.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2 bg-white border border-input rounded-md px-3 h-9">
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
            className="text-sm text-gray-700 bg-transparent focus:outline-none" />
          <span className="text-xs text-gray-400">–</span>
          <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)}
            className="text-sm text-gray-700 bg-transparent focus:outline-none" />
        </div>

        <Button size="sm" className="!bg-[#1D4ED8] hover:!bg-[#1e40af] text-white gap-1.5">
          <Filter size={13} /> Filter
        </Button>
      </div>

      {/* Row 1 — KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard label="Total Reports" value={(stats?.total_reports ?? 0).toLocaleString()} sub="vs last 7 days" change={stats?.total_reports_change} />
        <KpiCard label="Active Incidents" value={(byStatus["SUBMITTED"] ?? 0).toLocaleString()} sub="vs last 7 days" valueColor="text-blue-600" change={byStatusChange["SUBMITTED"]} />
        <KpiCard label="Panic Alerts" value={(byStatus["ESCALATED"] ?? 0).toLocaleString()} sub="vs last 7 days" valueColor="text-red-500" change={byStatusChange["ESCALATED"]} />
        <KpiCard label="Resolved" value={(byStatus["CLOSED"] ?? 0).toLocaleString()} sub="vs last 7 days" valueColor="text-green-600" change={byStatusChange["CLOSED"]} />
        <KpiCard label="Agents Online" value={(stats?.agents_online ?? 0).toLocaleString()} sub="Right now" valueColor="text-green-600" change={stats?.agents_online_change} />
      </div>

      {/* Row 2 — Reports Over Time | Reports by Category | Recent Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-5">
        {/* Line chart — 3/7 */}
        <div className="lg:col-span-3 bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800">Reports Over Time</h2>
            <span className="text-xs text-gray-400">Selected period</span>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={overTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="day" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(5)} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              <Line type="monotone" dataKey="count" stroke="#3B82F6" strokeWidth={2.5} dot={{ r: 3, fill: "#3B82F6" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Pie chart — 2/7 */}
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <h2 className="font-semibold text-gray-800 mb-3">Reports by Category</h2>
          {byCategory.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-gray-400 text-sm">No data yet</div>
          ) : (
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <PieChart width={120} height={120}>
                  <Pie data={byCategory.slice(0, 5)} dataKey="count" cx="50%" cy="50%" innerRadius={34} outerRadius={56} paddingAngle={2}>
                    {byCategory.slice(0, 5).map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                </PieChart>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-base font-bold text-gray-800">{catTotal.toLocaleString()}</span>
                  <span className="text-[9px] text-gray-400">Total</span>
                </div>
              </div>
              <CategoryLegend data={byCategory.slice(0, 5)} total={catTotal} />
            </div>
          )}
        </div>

        {/* Recent Alerts — 2/7 */}
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800">Recent Alerts</h2>
            <Link to="/alerts" className="text-xs text-blue-500 hover:underline">View All →</Link>
          </div>
          <div className="divide-y divide-gray-100">
            {recentAlerts.length === 0 && <p className="px-4 py-4 text-sm text-gray-400">No recent alerts.</p>}
            {recentAlerts.slice(0, 5).map((a) => (
              <div key={a.id} className="flex items-start gap-2 px-4 py-2.5">
                {a.status === "ESCALATED"
                  ? <AlertTriangle size={13} className="text-red-500 mt-0.5 shrink-0" />
                  : <Clock size={13} className="text-blue-500 mt-0.5 shrink-0" />}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-gray-800 truncate">{a.title}</p>
                  <p className="text-[10px] text-gray-400 truncate">{a.subcategory} · {a.location}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className={`inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-medium ${a.status === "ESCALATED" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"}`}>
                    {a.status}
                  </span>
                  <p className="text-[9px] text-gray-400 mt-0.5">
                    {a.created_at ? new Date(a.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 3 — Live Incident Map | Top Affected Districts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800">Live Incident Map</h2>
            <div className="flex items-center gap-3 text-xs text-gray-400">
              <span>{gpsPositions.size} agent{gpsPositions.size !== 1 ? "s" : ""} tracked</span>
              <Link to="/map" className="text-blue-500 hover:underline">Full map →</Link>
            </div>
          </div>
          <Suspense fallback={<div className="h-[340px] flex items-center justify-center text-sm text-gray-400">Loading map…</div>}>
            <AgentMap locationName={mapLocationName} dateFrom={dateFrom} dateTo={dateTo} />
          </Suspense>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100">
            <h2 className="font-semibold text-gray-800">Top Affected Districts</h2>
          </div>
          <div className="px-5 pt-3">
            <div className="grid grid-cols-3 text-xs text-gray-400 font-medium pb-2 border-b border-gray-100">
              <span>District</span>
              <span className="text-center">Reports</span>
              <span className="text-right">Change</span>
            </div>
            {topDistricts.length === 0 && <p className="text-sm text-gray-400 py-3">No data yet.</p>}
            {topDistricts.map((d) => (
              <div key={d.district} className="grid grid-cols-3 items-center py-2 border-b border-gray-50 last:border-0">
                <span className="text-sm text-gray-700 font-medium truncate">{d.district}</span>
                <span className="text-sm font-bold text-gray-800 text-center">{d.count.toLocaleString()}</span>
                <span className="text-right"><ChangeBadge value={d.change} /></span>
              </div>
            ))}
          </div>
          <div className="px-5 pb-4 pt-2">
            <Link to="/reports" className="text-xs text-blue-500 hover:underline">View Full Analytics →</Link>
          </div>
        </div>
      </div>

      {/* Row 4 — Alert Statistics */}
      <AlertKpiCards />

      {/* Row 5 — Task Reports */}
      <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-gray-800">Task Reports</h2>
          <Link to="/tasks" className="text-xs text-blue-500 hover:underline">View All Tasks →</Link>
        </div>
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "Total Tasks", value: stats?.total_tasks ?? 0, color: "text-gray-800" },
            { label: "Pending", value: stats?.pending_tasks ?? 0, color: "text-amber-600" },
            { label: "Completed", value: (stats?.total_tasks ?? 0) - (stats?.pending_tasks ?? 0), color: "text-green-600" },
          ].map((r) => (
            <div key={r.label} className="text-center p-4 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-500 uppercase tracking-wide">{r.label}</p>
              <p className={`text-2xl font-bold mt-1 ${r.color}`}>{r.value.toLocaleString()}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
