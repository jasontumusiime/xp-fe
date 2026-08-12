import { createFileRoute } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Trash2, Plus } from "lucide-react"

import { GeographicalService } from "@/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogClose, DialogContent, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import { LoadingButton } from "@/components/ui/loading-button"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

export const Route = createFileRoute("/_layout/admin/locations")({
  component: AdminLocations,
})

function AddDialog({
  title,
  onSave,
  isPending,
  children,
}: {
  title: string
  onSave: (name: string) => void
  isPending: boolean
  children?: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")

  const handleSave = () => {
    if (!name.trim()) return
    onSave(name.trim())
    setName("")
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><Plus className="mr-1 h-3 w-3" />Add</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div className="space-y-3 py-2">
          {children}
          <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <DialogFooter>
          <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
          <LoadingButton loading={isPending} onClick={handleSave}>Save</LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Section({
  title,
  items,
  onDelete,
  isDeleting,
  addDialog,
}: {
  title: string
  items: { id: string; name: string }[]
  onDelete: (id: string) => void
  isDeleting: boolean
  addDialog: React.ReactNode
}) {
  return (
    <div className="rounded-md border">
      <div className="flex items-center justify-between px-4 py-3 border-b bg-muted">
        <h2 className="font-semibold text-sm">{title}</h2>
        {addDialog}
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-4 text-sm text-muted-foreground">None added yet.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between px-4 py-2 border-t text-sm hover:bg-muted/40">
              <span>{item.name}</span>
              <Button variant="ghost" size="icon" disabled={isDeleting} onClick={() => onDelete(item.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ParentSelect({
  label,
  items,
  value,
  onChange,
}: {
  label: string
  items: { id: string; name: string }[]
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">Select parent {label}</p>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger><SelectValue placeholder={label} /></SelectTrigger>
        <SelectContent>
          {items.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}

function AdminLocations() {
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const [selRegion, setSelRegion] = useState("")
  const [selSector, setSelSector] = useState("")
  const [selDistrict, setSelDistrict] = useState("")
  const [selCounty, setSelCounty] = useState("")
  const [selSubcounty, setSelSubcounty] = useState("")

  const { data: regions } = useQuery({ queryKey: ["geo-regions"], queryFn: () => GeographicalService.listRegions() })
  const { data: sectors } = useQuery({ queryKey: ["geo-sectors", selRegion], queryFn: () => GeographicalService.listSectors({ regionId: selRegion || undefined }) })
  const { data: districts } = useQuery({ queryKey: ["geo-districts", selSector], queryFn: () => GeographicalService.listDistricts({ sectorId: selSector || undefined }) })
  const { data: counties } = useQuery({ queryKey: ["geo-counties", selDistrict], queryFn: () => GeographicalService.listCounties({ districtId: selDistrict || undefined }) })
  const { data: subcounties } = useQuery({ queryKey: ["geo-subcounties", selCounty], queryFn: () => GeographicalService.listSubcounties({ countyId: selCounty || undefined }) })
  const { data: parishes } = useQuery({ queryKey: ["geo-parishes", selSubcounty], queryFn: () => GeographicalService.listParishes({ subcountyId: selSubcounty || undefined }) })

  const inv = (...keys: string[][]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: k }))

  const addRegion = useMutation({
    mutationFn: (name: string) => GeographicalService.createRegion({ requestBody: { name } }),
    onSuccess: () => { showSuccessToast("Region added"); inv(["geo-regions"]) },
    onError: handleError.bind(showErrorToast),
  })
  const delRegion = useMutation({
    mutationFn: (id: string) => GeographicalService.deleteRegion({ regionId: id }),
    onSuccess: () => { showSuccessToast("Deleted"); inv(["geo-regions"], ["geo-sectors"]) },
    onError: handleError.bind(showErrorToast),
  })

  const addSector = useMutation({
    mutationFn: (name: string) => GeographicalService.createSector({ requestBody: { name, region_id: selRegion } }),
    onSuccess: () => { showSuccessToast("Sector added"); inv(["geo-sectors", selRegion]) },
    onError: handleError.bind(showErrorToast),
  })
  const delSector = useMutation({
    mutationFn: (id: string) => GeographicalService.deleteSector({ sectorId: id }),
    onSuccess: () => { showSuccessToast("Deleted"); inv(["geo-sectors", selRegion], ["geo-districts"]) },
    onError: handleError.bind(showErrorToast),
  })

  const addDistrict = useMutation({
    mutationFn: (name: string) => GeographicalService.createDistrict({ requestBody: { name, sector_id: selSector } }),
    onSuccess: () => { showSuccessToast("District added"); inv(["geo-districts", selSector]) },
    onError: handleError.bind(showErrorToast),
  })
  const delDistrict = useMutation({
    mutationFn: (id: string) => GeographicalService.deleteDistrict({ districtId: id }),
    onSuccess: () => { showSuccessToast("Deleted"); inv(["geo-districts", selSector], ["geo-counties"]) },
    onError: handleError.bind(showErrorToast),
  })

  const addCounty = useMutation({
    mutationFn: (name: string) => GeographicalService.createCounty({ requestBody: { name, district_id: selDistrict } }),
    onSuccess: () => { showSuccessToast("County added"); inv(["geo-counties", selDistrict]) },
    onError: handleError.bind(showErrorToast),
  })
  const delCounty = useMutation({
    mutationFn: (id: string) => GeographicalService.deleteCounty({ countyId: id }),
    onSuccess: () => { showSuccessToast("Deleted"); inv(["geo-counties", selDistrict], ["geo-subcounties"]) },
    onError: handleError.bind(showErrorToast),
  })

  const addSubcounty = useMutation({
    mutationFn: (name: string) => GeographicalService.createSubcounty({ requestBody: { name, county_id: selCounty } }),
    onSuccess: () => { showSuccessToast("SubCounty added"); inv(["geo-subcounties", selCounty]) },
    onError: handleError.bind(showErrorToast),
  })
  const delSubcounty = useMutation({
    mutationFn: (id: string) => GeographicalService.deleteSubcounty({ subcountyId: id }),
    onSuccess: () => { showSuccessToast("Deleted"); inv(["geo-subcounties", selCounty], ["geo-parishes"]) },
    onError: handleError.bind(showErrorToast),
  })

  const addParish = useMutation({
    mutationFn: (name: string) => GeographicalService.createParish({ requestBody: { name, subcounty_id: selSubcounty } }),
    onSuccess: () => { showSuccessToast("Parish added"); inv(["geo-parishes", selSubcounty]) },
    onError: handleError.bind(showErrorToast),
  })
  const delParish = useMutation({
    mutationFn: (id: string) => GeographicalService.deleteParish({ parishId: id }),
    onSuccess: () => { showSuccessToast("Deleted"); inv(["geo-parishes", selSubcounty]) },
    onError: handleError.bind(showErrorToast),
  })

  const regionList = regions?.data ?? []
  const sectorList = (sectors?.data ?? []).filter((s) => !selRegion || s.region_id === selRegion)
  const districtList = (districts?.data ?? []).filter((d) => !selSector || d.sector_id === selSector)
  const countyList = (counties?.data ?? []).filter((c) => !selDistrict || c.district_id === selDistrict)
  const subcountyList = (subcounties?.data ?? []).filter((s) => !selCounty || s.county_id === selCounty)
  const parishList = (parishes?.data ?? []).filter((p) => !selSubcounty || p.subcounty_id === selSubcounty)

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Geographical Locations</h1>
      <p className="text-sm text-muted-foreground">
        Build the hierarchy top-down: Region → Sector → District → County → SubCounty → Parish.
      </p>

      <Section
        title="Regions"
        items={regionList}
        onDelete={(id) => delRegion.mutate(id)}
        isDeleting={delRegion.isPending}
        addDialog={<AddDialog title="Add Region" onSave={(n) => addRegion.mutate(n)} isPending={addRegion.isPending} />}
      />

      <Section
        title="Sectors"
        items={sectorList}
        onDelete={(id) => delSector.mutate(id)}
        isDeleting={delSector.isPending}
        addDialog={
          <AddDialog title="Add Sector" onSave={(n) => addSector.mutate(n)} isPending={addSector.isPending}>
            <ParentSelect label="Region" items={regionList} value={selRegion} onChange={(v) => { setSelRegion(v); setSelSector(""); setSelDistrict(""); setSelCounty(""); setSelSubcounty("") }} />
          </AddDialog>
        }
      />

      <Section
        title="Districts"
        items={districtList}
        onDelete={(id) => delDistrict.mutate(id)}
        isDeleting={delDistrict.isPending}
        addDialog={
          <AddDialog title="Add District" onSave={(n) => addDistrict.mutate(n)} isPending={addDistrict.isPending}>
            <ParentSelect label="Sector" items={sectorList} value={selSector} onChange={(v) => { setSelSector(v); setSelDistrict(""); setSelCounty(""); setSelSubcounty("") }} />
          </AddDialog>
        }
      />

      <Section
        title="Counties"
        items={countyList}
        onDelete={(id) => delCounty.mutate(id)}
        isDeleting={delCounty.isPending}
        addDialog={
          <AddDialog title="Add County" onSave={(n) => addCounty.mutate(n)} isPending={addCounty.isPending}>
            <ParentSelect label="District" items={districtList} value={selDistrict} onChange={(v) => { setSelDistrict(v); setSelCounty(""); setSelSubcounty("") }} />
          </AddDialog>
        }
      />

      <Section
        title="SubCounties"
        items={subcountyList}
        onDelete={(id) => delSubcounty.mutate(id)}
        isDeleting={delSubcounty.isPending}
        addDialog={
          <AddDialog title="Add SubCounty" onSave={(n) => addSubcounty.mutate(n)} isPending={addSubcounty.isPending}>
            <ParentSelect label="County" items={countyList} value={selCounty} onChange={(v) => { setSelCounty(v); setSelSubcounty("") }} />
          </AddDialog>
        }
      />

      <Section
        title="Parishes"
        items={parishList}
        onDelete={(id) => delParish.mutate(id)}
        isDeleting={delParish.isPending}
        addDialog={
          <AddDialog title="Add Parish" onSave={(n) => addParish.mutate(n)} isPending={addParish.isPending}>
            <ParentSelect label="SubCounty" items={subcountyList} value={selSubcounty} onChange={setSelSubcounty} />
          </AddDialog>
        }
      />
    </div>
  )
}
