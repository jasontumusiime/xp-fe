import { createFileRoute } from "@tanstack/react-router"
import { useState, useEffect } from "react"
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { useWebSocket } from "@/hooks/useWebSocket"
import { UsersService, GeographicalService } from "@/client"
import { useQuery, useMutation } from "@tanstack/react-query"
import { OpenAPI } from "@/client/core/OpenAPI"
import { request as __request } from "@/client/core/request"
import useAuth from "@/hooks/useAuth"
import type { DevicesPublic } from "@/client/types.gen"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export const Route = createFileRoute("/_layout/map")({ component: LiveMap })

delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
})

const PIN_SIZE: [number, number] = [15, 25]
const PIN_ANCHOR: [number, number] = [7, 25]
const PIN_POPUP: [number, number] = [1, -20]
const SHADOW_SIZE: [number, number] = [25, 25]

const GEO_BOUNDS: Record<string, [number, number, number, number]> = {
  "Central":              [-0.8, 31.2, 1.2, 33.0],
  "Eastern":              [0.5,  33.0, 3.5, 35.0],
  "Northern":             [2.0,  30.5, 4.2, 35.0],
  "Western":              [-1.5, 29.5, 1.5, 31.5],
  "Kampala Metropolitan": [0.1,  32.4, 0.6, 32.9],
  "Buganda":   [-0.8, 31.2, 0.5, 32.5],
  "Busoga":    [0.2,  33.0, 1.0, 34.0],
  "Bunyoro":   [0.8,  31.0, 2.0, 32.5],
  "Bukedi":    [0.5,  33.8, 1.5, 34.5],
  "Bugisu":    [0.8,  34.0, 1.5, 34.8],
  "Teso":      [1.0,  33.2, 2.2, 34.2],
  "Karamoja":  [2.5,  33.5, 4.2, 35.0],
  "Acholi":    [2.5,  31.5, 3.8, 33.5],
  "Lango":     [1.8,  32.0, 2.8, 33.5],
  "West Nile": [2.2,  30.5, 3.8, 31.8],
  "Ankole":    [-0.8, 29.8, 0.5, 31.0],
  "Kigezi":    [-1.5, 29.5, 0.0, 30.5],
  "Tooro":     [0.0,  30.0, 1.0, 31.0],
  "Kampala":   [0.25, 32.52, 0.42, 32.68],
  "Wakiso":    [0.1,  32.3, 0.6, 32.9],
  "Masaka":              [-0.5, 31.5, 0.0, 32.0],
  "Mubende":             [0.2,  31.3, 0.8, 32.0],
  "Mityana":             [0.3,  32.0, 0.7, 32.4],
  "Kiboga":              [0.7,  31.5, 1.1, 32.0],
  "Jinja":               [0.3,  33.1, 0.6, 33.4],
  "Iganga":              [0.5,  33.3, 0.9, 33.7],
  "Kamuli":              [0.8,  33.0, 1.2, 33.5],
  "Bugiri":              [0.4,  33.6, 0.8, 34.0],
  "Hoima":               [1.2,  31.2, 1.8, 31.8],
  "Masindi":             [1.5,  31.5, 2.0, 32.2],
  "Kibaale":             [0.8,  31.0, 1.4, 31.6],
  "Tororo":              [0.5,  34.0, 0.9, 34.4],
  "Busia":               [0.3,  34.0, 0.6, 34.3],
  "Pallisa":             [1.0,  33.6, 1.4, 34.0],
  "Mbale":               [0.9,  34.0, 1.3, 34.4],
  "Sironko":             [1.1,  34.2, 1.5, 34.7],
  "Manafwa":             [0.9,  34.3, 1.2, 34.7],
  "Soroti":              [1.5,  33.3, 2.0, 33.8],
  "Kumi":                [1.3,  33.8, 1.7, 34.2],
  "Kaberamaido":         [1.5,  33.0, 2.0, 33.5],
  "Moroto":              [2.3,  34.3, 3.0, 35.0],
  "Kotido":              [2.8,  33.8, 3.8, 34.8],
  "Abim":                [2.5,  33.0, 3.0, 33.8],
  "Gulu":                [2.5,  32.0, 3.0, 32.8],
  "Kitgum":              [3.0,  32.5, 3.8, 33.5],
  "Pader":               [2.8,  32.8, 3.3, 33.5],
  "Lira":                [2.0,  32.5, 2.5, 33.2],
  "Apac":                [1.8,  32.3, 2.3, 33.0],
  "Oyam":                [1.9,  32.0, 2.4, 32.8],
  "Arua":                [2.8,  30.7, 3.5, 31.5],
  "Nebbi":               [2.3,  31.0, 2.9, 31.6],
  "Zombo":               [2.5,  30.8, 3.0, 31.3],
  "Mbarara":             [-0.5, 30.3, 0.2, 31.0],
  "Bushenyi":            [-0.8, 30.0, -0.2, 30.6],
  "Ntungamo":            [-1.2, 29.8, -0.5, 30.4],
  "Kabale":              [-1.5, 29.8, -0.9, 30.3],
  "Kisoro":              [-1.5, 29.5, -1.0, 29.9],
  "Rukungiri":           [-0.9, 29.8, -0.3, 30.3],
  "Fort Portal":         [0.5,  30.1, 0.9, 30.5],
  "Kyenjojo":            [0.5,  30.5, 1.0, 31.0],
  "Kamwenge":            [0.2,  30.3, 0.7, 30.8],
  "Kampala Central":     [0.30, 32.55, 0.38, 32.63],
  "Kawempe":             [0.36, 32.54, 0.43, 32.62],
  "Makindye":            [0.27, 32.56, 0.34, 32.64],
  "Nakawa":              [0.31, 32.60, 0.38, 32.68],
  "Rubaga":              [0.29, 32.53, 0.36, 32.61],
  "Entebbe":             [0.04, 32.42, 0.18, 32.52],
  "Nansana":             [0.35, 32.50, 0.42, 32.58],
  "Kira":                [0.35, 32.60, 0.45, 32.72],
  "Makindye Ssabagabo":  [0.18, 32.52, 0.30, 32.62],
}

function getGeoBounds(name: string): L.LatLngBoundsExpression | null {
  const b = GEO_BOUNDS[name]
  return b ? [[b[0], b[1]], [b[2], b[3]]] : null
}

function MapAutoZoom({ locationName }: { locationName: string }) {
  const map = useMap()
  useEffect(() => {
    if (!locationName) return
    const bounds = getGeoBounds(locationName)
    if (bounds) map.fitBounds(bounds, { padding: [20, 20] })
  }, [locationName, map])
  return null
}

const agentIconOnline = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: PIN_SIZE, iconAnchor: PIN_ANCHOR, popupAnchor: PIN_POPUP, shadowSize: SHADOW_SIZE,
})

const agentIconOffline = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-grey.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: PIN_SIZE, iconAnchor: PIN_ANCHOR, popupAnchor: PIN_POPUP, shadowSize: SHADOW_SIZE,
})

type AgentPosition = { agent_id: string; lat: number; lng: number; recorded_at: string }
type GpsLogPublic = { id: string; agent_id: string; latitude: number; longitude: number; recorded_at: string }
type ReportMapItem = { id: string; title: string; status: string; latitude: number | null; longitude: number | null; subcategory_id: string; created_at: string | null }
type SubcategoryItem = { id: string; name: string; category_id: string }
type CategoryItem = { id: string; name: string }
type MlAlert = { id: string; category: string; title: string; description: string; severity_score: number; is_active: boolean; created_at: string; latitude: number | null; longitude: number | null }

const ALERT_COLORS: Record<string, string> = {
  HOTSPOT: "#EF4444",
  INCIDENT: "#F59E0B",
  COMMUNITY_TENSION: "#3B82F6",
  POLICE_OPERATION: "#9CA3AF",
}
const ALERT_LABELS: Record<string, string> = {
  HOTSPOT: "Hotspot",
  INCIDENT: "Incident",
  COMMUNITY_TENSION: "Community Tension",
  POLICE_OPERATION: "Police Operation",
}

// Icon caches — created once per category/letter, not on every render
const ALERT_ICON_CACHE = new Map<string, L.DivIcon>()
function alertDivIcon(category: string): L.DivIcon {
  if (!ALERT_ICON_CACHE.has(category)) {
    const color = ALERT_COLORS[category] ?? "#9CA3AF"
    ALERT_ICON_CACHE.set(category, L.divIcon({
      className: "",
      html: `<div style="width:16px;height:16px;border-radius:50%;background:${color};border:2.5px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,0.5);opacity:0.9"></div>`,
      iconSize: [16, 16], iconAnchor: [8, 8], popupAnchor: [0, -10],
    }))
  }
  return ALERT_ICON_CACHE.get(category)!
}

const CAT_PALETTE = ["#EF4444","#F97316","#EAB308","#22C55E","#3B82F6","#8B5CF6","#06B6D4","#EC4899"]
function catColor(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return CAT_PALETTE[h % CAT_PALETTE.length]
}
const REPORT_ICON_CACHE = new Map<string, L.DivIcon>()
function reportDivIcon(letter: string, color: string): L.DivIcon {
  const key = `${letter}:${color}`
  if (!REPORT_ICON_CACHE.has(key)) {
    REPORT_ICON_CACHE.set(key, L.divIcon({
      className: "",
      html: `<div style="width:18px;height:18px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.4);display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;color:#fff;line-height:1">${letter}</div>`,
      iconSize: [18, 18], iconAnchor: [9, 9], popupAnchor: [0, -10],
    }))
  }
  return REPORT_ICON_CACHE.get(key)!
}

function LiveMap() {
  const { role, user } = useAuth()

  // Filter state
  const [regionId, setRegionId] = useState("")
  const [sectorId, setSectorId] = useState("")
  const [districtId, setDistrictId] = useState("")
  const [parishId, setParishId] = useState("")
  const [showAlerts, setShowAlerts] = useState(true)

  const [positions, setPositions] = useState<Map<string, AgentPosition>>(new Map())

  const { data: latestPositions } = useQuery({
    queryKey: ["gps-latest"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/gps/latest" }) as Promise<GpsLogPublic[]>,
  })

  useEffect(() => {
    if (!latestPositions) return
    setPositions((prev) => {
      const next = new Map(prev)
      latestPositions.forEach((d) => next.set(d.agent_id, { agent_id: d.agent_id, lat: d.latitude, lng: d.longitude, recorded_at: d.recorded_at }))
      return next
    })
  }, [latestPositions])

  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
    enabled: role === "HQ_ADMIN",
    retry: false,
  })

  const { data: devicesData } = useQuery<DevicesPublic>({
    queryKey: ["devices-map"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/devices/" }) as Promise<DevicesPublic>,
    retry: false,
    refetchInterval: 30_000,
  })

  const { data: reportsData } = useQuery<{ data: ReportMapItem[] }>({
    queryKey: ["reports-map"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/reports/", query: { limit: 50 } }) as Promise<{ data: ReportMapItem[] }>,
    retry: false,
    staleTime: 120_000,
  })

  const { data: subcatsData } = useQuery<{ data: SubcategoryItem[] }>({
    queryKey: ["subcategories-all"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/categories/subcategories" }) as Promise<{ data: SubcategoryItem[] }>,
    retry: false,
  })

  const { data: catsData } = useQuery<{ data: CategoryItem[] }>({
    queryKey: ["categories-all"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/categories/" }) as Promise<{ data: CategoryItem[] }>,
    retry: false,
  })

  // Geo data for filters and jurisdiction zoom
  const { data: regions } = useQuery({ queryKey: ["geo-regions"], queryFn: () => GeographicalService.listRegions() })
  const { data: sectors } = useQuery({ queryKey: ["geo-sectors", regionId], queryFn: () => GeographicalService.listSectors({ regionId: regionId || undefined }) })
  const { data: districts } = useQuery({ queryKey: ["geo-districts", sectorId], queryFn: () => GeographicalService.listDistricts({ sectorId: sectorId || undefined }) })
  const { data: parishes } = useQuery({ queryKey: ["geo-parishes", districtId], queryFn: () => GeographicalService.listParishes({ subcountyId: districtId || undefined }) })
  const { data: allDistricts } = useQuery({ queryKey: ["geo-districts-all"], queryFn: () => GeographicalService.listDistricts({}) })
  const { data: allParishes } = useQuery({ queryKey: ["geo-parishes-all"], queryFn: () => GeographicalService.listParishes({}), enabled: false })
  const { data: allSectors } = useQuery({ queryKey: ["geo-sectors-all"], queryFn: () => GeographicalService.listSectors({}) })

  // Resolve logged-in user's jurisdiction for default zoom
  const userGeoId = user?.geographical_id ?? null
  const jurisdictionName = (() => {
    if (!userGeoId) return ""
    const foundParish = allParishes?.data.find((p) => p.id === userGeoId)
    if (foundParish) return allDistricts?.data.find((d) => d.id === userGeoId)?.name ?? foundParish.name
    const foundDistrict = allDistricts?.data.find((d) => d.id === userGeoId)
    if (foundDistrict) return foundDistrict.name
    const foundSector = allSectors?.data.find((s: { id: string; name: string }) => s.id === userGeoId)
    if (foundSector) return foundSector.name
    return regions?.data.find((r) => r.id === userGeoId)?.name ?? ""
  })()

  // Resolve selected filter location name for zoom (filter takes priority over jurisdiction)
  const selectedParishName = parishId ? allParishes?.data.find((p) => p.id === parishId)?.name : undefined
  const mapLocationName =
    (parishId && selectedParishName) ||
    (districtId && districts?.data.find((d) => d.id === districtId)?.name) ||
    (sectorId && sectors?.data.find((s: { id: string; name: string }) => s.id === sectorId)?.name) ||
    (regionId && regions?.data.find((r) => r.id === regionId)?.name) ||
    jurisdictionName ||
    ""

  // Role-based filter visibility (same rules as dashboard)
  const showRegion   = role === "HQ_ADMIN" || role === "DG"
  const showSector   = showRegion || role === "RISO"
  const showDistrict = showSector || role === "SISO"
  const showParish   = showDistrict || role === "DISO"

  const agentNames = new Map(
    (users?.data ?? []).filter((u) => u.role === "AGENT").map((u) => [u.id, u.full_name ?? u.email])
  )

  const agentPhones = new Map(
    (users?.data ?? []).filter((u) => u.role === "AGENT" && u.phone_number).map((u) => [u.id, u.phone_number!])
  )

  const callAgent = useMutation({
    mutationFn: (userId: string) => __request(OpenAPI, { method: "POST", url: `/api/v1/comms/call-agent/${userId}` }),
  })

  const agentStatus = new Map(
    (devicesData?.data ?? []).filter((d) => d.assigned_to).map((d) => [d.assigned_to!, d.status])
  )

  const catById = new Map((catsData?.data ?? []).map((c) => [c.id, c.name]))
  const subcatToCatName = new Map((subcatsData?.data ?? []).map((s) => [s.id, catById.get(s.category_id) ?? "?"]))
  const reportMarkers = (reportsData?.data ?? []).filter((r) => r.latitude != null && r.longitude != null)

  const { data: alertsData } = useQuery<{ data: MlAlert[] }>({
    queryKey: ["alerts-map"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/alerts/", query: { is_active: "true", limit: "50" } }) as Promise<{ data: MlAlert[] }>,
    retry: false,
    staleTime: 120_000,
  })
  const alertMarkers = (alertsData?.data ?? []).filter((a) => a.latitude != null && a.longitude != null)

  useWebSocket((msg) => {
    if (msg.type === "gps") {
      setPositions((prev) => {
        const next = new Map(prev)
        next.set(msg.agent_id, msg)
        return next
      })
    }
  })

  const markers = Array.from(positions.values())
  const hasFilters = showRegion || showSector || showDistrict || showParish

  return (
    <div className="flex flex-col h-full -m-6">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-white border-b border-gray-200 shrink-0 relative z-[1000]">
        <div>
          <h1 className="text-base font-semibold text-gray-800">Live Agent Map</h1>
          <p className="text-xs text-gray-400">{markers.length} agent{markers.length !== 1 ? "s" : ""} with known positions</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasFilters && (
            <>
              {showRegion && (
                <Select value={regionId} onValueChange={(v) => { setRegionId(v === "_all" ? "" : v); setSectorId(""); setDistrictId(""); setParishId("") }}>
                  <SelectTrigger className="w-36 h-8 text-xs bg-white"><SelectValue placeholder="All Regions" /></SelectTrigger>
                  <SelectContent className="z-[2000]">
                    <SelectItem value="_all">All Regions</SelectItem>
                    {regions?.data.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              {showSector && (
                <Select value={sectorId} onValueChange={(v) => { setSectorId(v === "_all" ? "" : v); setDistrictId(""); setParishId("") }}>
                  <SelectTrigger className="w-36 h-8 text-xs bg-white"><SelectValue placeholder="All Sectors" /></SelectTrigger>
                  <SelectContent className="z-[2000]">
                    <SelectItem value="_all">All Sectors</SelectItem>
                    {sectors?.data.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              {showDistrict && (
                <Select value={districtId} onValueChange={(v) => { setDistrictId(v === "_all" ? "" : v); setParishId("") }}>
                  <SelectTrigger className="w-36 h-8 text-xs bg-white"><SelectValue placeholder="All Districts" /></SelectTrigger>
                  <SelectContent className="z-[2000]">
                    <SelectItem value="_all">All Districts</SelectItem>
                    {districts?.data.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
              {showParish && (
                <Select value={parishId} onValueChange={(v) => setParishId(v === "_all" ? "" : v)}>
                  <SelectTrigger className="w-36 h-8 text-xs bg-white"><SelectValue placeholder="All Sub-Counties" /></SelectTrigger>
                  <SelectContent className="z-[2000]">
                    <SelectItem value="_all">All Sub-Counties</SelectItem>
                    {parishes?.data.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              )}
            </>
          )}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAlerts((v) => !v)}
              className={`text-xs px-2 py-1 rounded border transition-colors ${showAlerts ? "bg-blue-50 border-blue-300 text-blue-700" : "bg-white border-gray-200 text-gray-400"}`}
            >
              {showAlerts ? "● Alerts On" : "○ Alerts Off"}
            </button>
            <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs text-gray-500">Live</span>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 relative">
        <MapContainer center={[1.3733, 32.2903]} zoom={7} style={{ height: "100%", width: "100%" }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapAutoZoom locationName={mapLocationName} />
          {markers.map((pos) => {
            const status = agentStatus.get(pos.agent_id)
            const icon = status === "OFFLINE" ? agentIconOffline : agentIconOnline
            return (
              <Marker key={pos.agent_id} position={[pos.lat, pos.lng]} icon={icon}>
                <Popup>
                  <div className="text-sm">
                    <p className="font-semibold">{agentNames.get(pos.agent_id) ?? "Agent"}</p>
                    {status && (
                      <p className={`text-xs ${status === "ONLINE" ? "text-green-600" : "text-gray-400"}`}>{status}</p>
                    )}
                    <p className="text-gray-500 text-xs">{pos.lat.toFixed(5)}, {pos.lng.toFixed(5)}</p>
                    <p className="text-gray-400 text-xs">{new Date(pos.recorded_at).toLocaleTimeString()}</p>
                    {agentPhones.has(pos.agent_id) && (
                      <button
                        className="mt-1 flex items-center gap-1 text-green-600 hover:text-green-700 text-xs font-medium"
                        onClick={() => callAgent.mutate(pos.agent_id)}
                        disabled={callAgent.isPending}
                      >
                        📞 {callAgent.isPending ? "Calling…" : `Call ${agentNames.get(pos.agent_id) ?? "Agent"}`}
                      </button>
                    )}
                  </div>
                </Popup>
              </Marker>
            )
          })}

          {reportMarkers.map((r) => {
            const catName = subcatToCatName.get(r.subcategory_id) ?? "?"
            const color = catColor(catName)
            return (
              <Marker key={r.id} position={[r.latitude!, r.longitude!]} icon={reportDivIcon(catName[0]?.toUpperCase() ?? "?", color)}>
                <Popup>
                  <div className="text-sm space-y-0.5">
                    <p className="font-semibold">{r.title}</p>
                    <p className="text-xs" style={{ color }}>{catName}</p>
                    <p className="text-gray-400 text-xs">{r.status}</p>
                    <p className="text-gray-400 text-xs">{r.created_at ? new Date(r.created_at).toLocaleString() : ""}</p>
                  </div>
                </Popup>
              </Marker>
            )
          })}

          {showAlerts && alertMarkers.map((a) => (
            <Marker key={a.id} position={[a.latitude!, a.longitude!]} icon={alertDivIcon(a.category)}>
              <Popup>
                <div className="text-sm space-y-0.5">
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-xs font-medium" style={{ color: ALERT_COLORS[a.category] ?? "#9CA3AF" }}>
                    {ALERT_LABELS[a.category] ?? a.category}
                  </p>
                  <p className="text-gray-400 text-xs">Severity: {Math.round(a.severity_score * 100)}%</p>
                  <p className="text-gray-400 text-xs">{new Date(a.created_at).toLocaleString()}</p>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {/* Alert legend */}
        {showAlerts && alertMarkers.length > 0 && (
          <div className="absolute bottom-4 right-4 z-[1000] bg-white/95 backdrop-blur-sm rounded-xl border border-gray-200 shadow-lg px-3 py-2 space-y-1">
            <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1">ML Alerts</p>
            {Object.entries(ALERT_LABELS).map(([cat, label]) => {
              const count = alertMarkers.filter((a) => a.category === cat).length
              if (count === 0) return null
              return (
                <div key={cat} className="flex items-center gap-2 text-xs">
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ background: ALERT_COLORS[cat] }} />
                  <span className="text-gray-700">{label}</span>
                  <span className="font-bold text-gray-900 ml-auto pl-2">{count}</span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
