import { useQuery } from "@tanstack/react-query"
import { GeographicalService } from "@/client"

// Maps each role to the geographical level it belongs to
// RISO → region, SISO → sector, DISO → district, GISO/AGENT → subcounty
const ROLE_GEO_LEVEL: Record<string, "region" | "sector" | "district" | "subcounty" | null> = {
  HQ_ADMIN: null,
  DG: null,
  RISO: "region",
  SISO: "sector",
  DISO: "district",
  GISO: "subcounty",
  AGENT: "subcounty",
}

const LEVEL_LABEL: Record<string, string> = {
  region: "Region",
  sector: "Sector",
  district: "District",
  subcounty: "SubCounty",
}

export function useGeoOptions(role: string, enabled: boolean) {
  const level = ROLE_GEO_LEVEL[role] ?? null

  const regions = useQuery({
    queryKey: ["geo-regions"],
    queryFn: () => GeographicalService.listRegions(),
    enabled: enabled && level === "region",
  })
  const sectors = useQuery({
    queryKey: ["geo-sectors"],
    queryFn: () => GeographicalService.listSectors(),
    enabled: enabled && level === "sector",
  })
  const districts = useQuery({
    queryKey: ["geo-districts"],
    queryFn: () => GeographicalService.listDistricts({}),
    enabled: enabled && level === "district",
  })
  const subcounties = useQuery({
    queryKey: ["geo-subcounties"],
    queryFn: () => GeographicalService.listSubcounties(),
    enabled: enabled && level === "subcounty",
  })

  const options: { id: string; name: string }[] =
    level === "region" ? (regions.data?.data ?? []) :
    level === "sector" ? (sectors.data?.data ?? []) :
    level === "district" ? (districts.data?.data ?? []) :
    level === "subcounty" ? (subcounties.data?.data ?? []) :
    []

  return {
    options,
    label: level ? LEVEL_LABEL[level] : null,
  }
}
