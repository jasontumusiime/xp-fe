import { useMutation, useQuery } from "@tanstack/react-query"
import { useEffect } from "react"
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet"
import L from "leaflet"
import { OpenAPI } from "@/client/core/OpenAPI"
import { request as __request } from "@/client/core/request"
import { useGpsContext } from "@/hooks/useGpsContext"
import type { DevicesPublic } from "@/client/types.gen"

// Fix default marker icons
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
})

const deviceIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [15, 25], iconAnchor: [7, 25], popupAnchor: [1, -20], shadowSize: [25, 25],
})
const deviceIconOffline = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-grey.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [15, 25], iconAnchor: [7, 25], popupAnchor: [1, -20], shadowSize: [25, 25],
})
const agentIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [15, 25], iconAnchor: [7, 25], popupAnchor: [1, -20], shadowSize: [25, 25],
})

const GEO_BOUNDS: Record<string, [number, number, number, number]> = {
  "Central": [-0.8,31.2,1.2,33.0], "Eastern": [0.5,33.0,3.5,35.0],
  "Northern": [2.0,30.5,4.2,35.0], "Western": [-1.5,29.5,1.5,31.5],
  "Kampala Metropolitan": [0.1,32.4,0.6,32.9],
  "Buganda": [-0.8,31.2,0.5,32.5], "Busoga": [0.2,33.0,1.0,34.0],
  "Bunyoro": [0.8,31.0,2.0,32.5], "Acholi": [2.5,31.5,3.8,33.5],
  "Lango": [1.8,32.0,2.8,33.5], "West Nile": [2.2,30.5,3.8,31.8],
  "Ankole": [-0.8,29.8,0.5,31.0], "Kigezi": [-1.5,29.5,0.0,30.5],
  "Tooro": [0.0,30.0,1.0,31.0], "Kampala": [0.25,32.52,0.42,32.68],
  "Wakiso": [0.1,32.3,0.6,32.9], "Gulu": [2.5,32.0,3.0,32.8],
  "Lira": [2.0,32.5,2.5,33.2], "Arua": [2.8,30.7,3.5,31.5],
  "Mbarara": [-0.5,30.3,0.2,31.0], "Mbale": [0.9,34.0,1.3,34.4],
  "Jinja": [0.3,33.1,0.6,33.4], "Masaka": [-0.5,31.5,0.0,32.0],
  "Soroti": [1.5,33.3,2.0,33.8], "Fort Portal": [0.5,30.1,0.9,30.5],
}

function getGeoBounds(name: string): L.LatLngBoundsExpression | null {
  const b = GEO_BOUNDS[name]
  return b ? [[b[0], b[1]], [b[2], b[3]]] : null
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

export const ALERT_COLORS: Record<string, string> = {
  HOTSPOT: "#EF4444", INCIDENT: "#F59E0B",
  COMMUNITY_TENSION: "#3B82F6", POLICE_OPERATION: "#9CA3AF",
}
const ALERT_ICON_CACHE = new Map<string, L.DivIcon>()
function alertDivIcon(category: string): L.DivIcon {
  if (!ALERT_ICON_CACHE.has(category)) {
    const color = ALERT_COLORS[category] ?? "#9CA3AF"
    ALERT_ICON_CACHE.set(category, L.divIcon({
      className: "",
      html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.5);opacity:0.85"></div>`,
      iconSize: [14, 14], iconAnchor: [7, 7], popupAnchor: [0, -8],
    }))
  }
  return ALERT_ICON_CACHE.get(category)!
}

type GpsLogPublic = { id: string; agent_id: string; latitude: number; longitude: number; recorded_at: string }
type ReportMapItem = { id: string; title: string; latitude: number | null; longitude: number | null; subcategory_id: string; created_at: string | null }
type SubcategoryItem = { id: string; name: string; category_id: string }
type CategoryItem = { id: string; name: string }
export type MlAlert = { id: string; category: string; title: string; description: string; severity_score: number; is_active: boolean; created_at: string; latitude: number | null; longitude: number | null; subcounty_id: string | null }

function MapAutoZoom({ locationName }: { locationName: string }) {
  const map = useMap()
  useEffect(() => {
    if (!locationName) return
    const bounds = getGeoBounds(locationName)
    if (bounds) map.fitBounds(bounds, { padding: [20, 20] })
  }, [locationName, map])
  return null
}

export default function AgentMap({ locationName, dateFrom, dateTo }: { locationName: string; dateFrom?: string; dateTo?: string }) {
  const { positions: wsPositions } = useGpsContext()

  const { data: latestPositions } = useQuery<GpsLogPublic[]>({
    queryKey: ["gps-latest"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/gps/latest" }) as Promise<GpsLogPublic[]>,
    retry: false,
  })
  const { data: devicesData } = useQuery<DevicesPublic>({
    queryKey: ["devices-map"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/devices/" }) as Promise<DevicesPublic>,
    retry: false,
  })
  const { data: reportsData } = useQuery<{ data: ReportMapItem[] }>({
    queryKey: ["reports-map"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/reports/", query: { limit: 200 } }) as Promise<{ data: ReportMapItem[] }>,
    retry: false, staleTime: 60_000,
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
  const { data: usersMapData } = useQuery<{ data: { id: string; full_name: string | null; phone_number: string | null }[] }>({
    queryKey: ["users-map"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/users/", query: { limit: "500" } }) as Promise<{ data: { id: string; full_name: string | null; phone_number: string | null }[] }>,
    retry: false,
  })

  // Alerts: backend handles jurisdiction scoping; we pass date filters
  const alertQuery: Record<string, string> = { is_active: "true", limit: "100" }
  if (dateFrom) alertQuery.date_from = dateFrom
  if (dateTo) alertQuery.date_to = dateTo
  const { data: alertsData } = useQuery<{ data: MlAlert[] }>({
    queryKey: ["alerts-map", dateFrom, dateTo],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/alerts/", query: alertQuery }) as Promise<{ data: MlAlert[] }>,
    retry: false, staleTime: 120_000,
  })

  const callAgent = useMutation({
    mutationFn: (userId: string) => __request(OpenAPI, { method: "POST", url: `/api/v1/comms/call-agent/${userId}` }),
  })

  const catById = new Map((catsData?.data ?? []).map((c) => [c.id, c.name]))
  const subcatToCatName = new Map((subcatsData?.data ?? []).map((s) => [s.id, catById.get(s.category_id) ?? "?"]))
  const userById = new Map((usersMapData?.data ?? []).map((u) => [u.id, u]))
  const devices = devicesData?.data ?? []
  const deviceByAgent = new Map(devices.filter((d) => d.assigned_to).map((d) => [d.assigned_to!, d]))

  const positions = new Map<string, { agent_id: string; lat: number; lng: number; recorded_at: string }>()
  latestPositions?.forEach((d) => positions.set(d.agent_id, { agent_id: d.agent_id, lat: d.latitude, lng: d.longitude, recorded_at: d.recorded_at }))
  wsPositions.forEach((p, id) => positions.set(id, p))
  const markers = Array.from(positions.values())

  const reportMarkers = (reportsData?.data ?? []).filter((r) => r.latitude != null && r.longitude != null)
  const alertMarkers = (alertsData?.data ?? []).filter((a) => a.latitude != null && a.longitude != null)

  return (
    <div style={{ height: 340 }}>
      <MapContainer center={[1.3733, 32.2903]} zoom={7} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapAutoZoom locationName={locationName} />
        {markers.map((pos) => {
          const device = deviceByAgent.get(pos.agent_id)
          const icon = device ? (device.status === "OFFLINE" ? deviceIconOffline : deviceIcon) : agentIcon
          return (
            <Marker key={pos.agent_id} position={[pos.lat, pos.lng]} icon={icon}>
              <Popup>
                <div className="text-sm space-y-0.5">
                  <p className="font-semibold">{device ? `${device.model} (${device.serial_number})` : "Agent"}</p>
                  {device && <p className="text-xs"><span className={device.status === "ONLINE" ? "text-green-600" : "text-gray-400"}>{device.status}</span></p>}
                  <p className="text-gray-500 text-xs">{pos.lat.toFixed(5)}, {pos.lng.toFixed(5)}</p>
                  <p className="text-gray-400 text-xs">{new Date(pos.recorded_at).toLocaleTimeString()}</p>
                  {device?.assigned_to && userById.get(device.assigned_to)?.phone_number && (
                    <button className="mt-1 flex items-center gap-1 text-green-600 hover:text-green-700 text-xs font-medium"
                      onClick={() => callAgent.mutate(device.assigned_to!)} disabled={callAgent.isPending}>
                      📞 {callAgent.isPending ? "Calling…" : `Call ${userById.get(device.assigned_to!)?.full_name ?? "Agent"}`}
                    </button>
                  )}
                </div>
              </Popup>
            </Marker>
          )
        })}
        {reportMarkers.map((r) => {
          const catName = subcatToCatName.get(r.subcategory_id) ?? "?"
          return (
            <Marker key={r.id} position={[r.latitude!, r.longitude!]} icon={reportDivIcon(catName[0]?.toUpperCase() ?? "?", catColor(catName))}>
              <Popup>
                <div className="text-sm space-y-0.5">
                  <p className="font-semibold">{r.title}</p>
                  <p className="text-xs" style={{ color: catColor(catName) }}>{catName}</p>
                  <p className="text-gray-400 text-xs">{r.created_at ? new Date(r.created_at).toLocaleString() : ""}</p>
                </div>
              </Popup>
            </Marker>
          )
        })}
        {alertMarkers.map((a) => (
          <Marker key={a.id} position={[a.latitude!, a.longitude!]} icon={alertDivIcon(a.category)}>
            <Popup>
              <div className="text-sm space-y-0.5">
                <p className="font-semibold">{a.title}</p>
                <p className="text-xs" style={{ color: ALERT_COLORS[a.category] ?? "#9CA3AF" }}>{a.category.replace("_", " ")}</p>
                <p className="text-gray-400 text-xs">Severity: {Math.round(a.severity_score * 100)}%</p>
                <p className="text-gray-400 text-xs">{new Date(a.created_at).toLocaleString()}</p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}
