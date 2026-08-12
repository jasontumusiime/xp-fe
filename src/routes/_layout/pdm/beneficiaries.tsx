import { createFileRoute } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { useState } from "react"
import { Search, RefreshCw, Plus } from "lucide-react"
import { TasksService, UsersService } from "@/client"
import { OpenAPI } from "@/client/core/OpenAPI"
import { request as __request } from "@/client/core/request"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LoadingButton } from "@/components/ui/loading-button"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

export const Route = createFileRoute("/_layout/pdm/beneficiaries")({
  component: BeneficiariesPage,
})

type SyncedBeneficiary = {
  id: string; external_beneficiary_id: string; full_name: string
  national_id: string | null; phone_number: string | null; district: string | null
  sub_county: string | null; parish: string | null; program_type: string | null
  enterprise: string | null; last_synced_at: string | null
}

const taskSchema = z.object({
  title: z.string().min(1, "Required"),
  assigned_to: z.string().min(1, "Required"),
  due_date: z.string().optional(),
})
type TaskForm = z.infer<typeof taskSchema>

function AssignTaskDialog({ beneficiary, onCreated }: { beneficiary: SyncedBeneficiary; onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const { data: usersData } = useQuery({
    queryKey: ["agents"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
    enabled: open,
  })
  const agents = (usersData?.data ?? []).filter((u) => u.role === "AGENT")
  const form = useForm<TaskForm>({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: `Verify beneficiary: ${beneficiary.full_name}`, assigned_to: "", due_date: "" },
  })
  const mutation = useMutation({
    mutationFn: (d: TaskForm) => TasksService.createTask({
      requestBody: { title: d.title, assigned_to: d.assigned_to, due_date: d.due_date || null, pdm_beneficiary_id: beneficiary.id },
    }),
    onSuccess: () => { showSuccessToast("Task assigned"); setOpen(false); onCreated() },
    onError: handleError.bind(showErrorToast),
  })
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Plus className="h-3 w-3 mr-1" />Assign Task</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Assign Verification Task</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Beneficiary: <span className="font-medium text-foreground">{beneficiary.full_name}</span></p>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => mutation.mutate(d))}>
              <div className="grid gap-4 py-2">
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem><FormLabel>Task Title *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="assigned_to" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Assign to Agent *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select agent…" /></SelectTrigger></FormControl>
                      <SelectContent>{agents.map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name ?? u.email}</SelectItem>)}</SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="due_date" render={({ field }) => (
                  <FormItem><FormLabel>Due Date</FormLabel><FormControl><Input type="date" {...field} /></FormControl></FormItem>
                )} />
              </div>
              <DialogFooter className="mt-2">
                <DialogClose asChild><Button variant="outline" type="button">Cancel</Button></DialogClose>
                <LoadingButton type="submit" loading={mutation.isPending}>Assign</LoadingButton>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  )
}

function BeneficiariesPage() {
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [search, setSearch] = useState("")
  const [districtFilter, setDistrictFilter] = useState("")
  const [subCountyFilter, setSubCountyFilter] = useState("")

  const { data: syncedData, isLoading } = useQuery({
    queryKey: ["synced-beneficiaries", search, districtFilter, subCountyFilter],
    queryFn: () => __request(OpenAPI, {
      method: "GET", url: "/api/v1/pdm/sync/beneficiaries",
      query: { ...(search ? { search } : {}), ...(districtFilter ? { district: districtFilter } : {}), ...(subCountyFilter ? { sub_county: subCountyFilter } : {}), limit: "200" },
    }) as Promise<{ data: SyncedBeneficiary[]; count: number }>,
  })

  const syncMutation = useMutation({
    mutationFn: () => __request(OpenAPI, { method: "POST", url: "/api/v1/pdm/sync/" }),
    onSuccess: () => {
      showSuccessToast("Synced successfully")
      qc.invalidateQueries({ queryKey: ["synced-beneficiaries"] })
    },
    onError: () => showErrorToast("Sync failed"),
  })

  const synced = syncedData?.data ?? []
  const districts = Array.from(new Set(synced.map((b) => b.district).filter(Boolean))) as string[]
  const subCounties = Array.from(new Set(
    synced.filter((b) => !districtFilter || b.district === districtFilter).map((b) => b.sub_county).filter(Boolean)
  )) as string[]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Beneficiaries</h2>
        <LoadingButton size="sm" loading={syncMutation.isPending} onClick={() => syncMutation.mutate()} className="!bg-[#22C55E] hover:!bg-green-600 text-white">
                  <RefreshCw className="h-4 w-4 mr-2" />Sync
                </LoadingButton>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by name or national ID…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={districtFilter || "_all"} onValueChange={(v) => { setDistrictFilter(v === "_all" ? "" : v); setSubCountyFilter("") }}>
          <SelectTrigger className="w-40"><SelectValue placeholder="All Districts" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Districts</SelectItem>
            {districts.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={subCountyFilter || "_all"} onValueChange={(v) => setSubCountyFilter(v === "_all" ? "" : v)}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All Sub-Counties" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">All Sub-Counties</SelectItem>
            {subCounties.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : (
        <div className="rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Name</th>
                <th className="text-left px-4 py-2 font-medium">National ID</th>
                <th className="text-left px-4 py-2 font-medium">District</th>
                <th className="text-left px-4 py-2 font-medium">Sub-County</th>
                <th className="text-left px-4 py-2 font-medium">Parish</th>
                <th className="text-left px-4 py-2 font-medium">Program</th>
                <th className="text-left px-4 py-2 font-medium">Enterprise</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {synced.map((b) => (
                <tr key={b.id} className="border-t hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2 font-medium">{b.full_name}</td>
                  <td className="px-4 py-2 text-muted-foreground">{b.national_id ?? "—"}</td>
                  <td className="px-4 py-2 text-muted-foreground">{b.district ?? "—"}</td>
                  <td className="px-4 py-2 text-muted-foreground">{b.sub_county ?? "—"}</td>
                  <td className="px-4 py-2 text-muted-foreground">{b.parish ?? "—"}</td>
                  <td className="px-4 py-2 text-muted-foreground">{b.program_type ?? "—"}</td>
                  <td className="px-4 py-2 text-muted-foreground">{b.enterprise ?? "—"}</td>
                  <td className="px-4 py-2 text-right">
                    <AssignTaskDialog beneficiary={b} onCreated={() => qc.invalidateQueries({ queryKey: ["pdm-tasks-all"] })} />
                  </td>
                </tr>
              ))}
              {synced.length === 0 && <tr><td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">No synced data. Click "Sync" to import.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
