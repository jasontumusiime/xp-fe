import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Search, RefreshCw, Plus, ClipboardList } from "lucide-react"
import { TasksService, UsersService } from "@/client"
import type { TaskPublic } from "@/client"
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

export const Route = createFileRoute("/_layout/pdm/disbursements")({
  component: DisbursementsPage,
})

const STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  DISBURSED: "bg-green-100 text-green-700",
  FAILED: "bg-red-100 text-red-700",
}

type SyncedDisbursement = {
  id: string; amount: number; currency: string
  disbursement_date: string | null; status: string | null
  beneficiary_id: string | null; beneficiary_external_id: string | null
  verification_status: string
}
type SyncedBeneficiary = { id: string; full_name: string; national_id: string | null }

const taskSchema = z.object({
  title: z.string().min(1, "Required"),
  assigned_to: z.string().min(1, "Required"),
  due_date: z.string().optional(),
})
type TaskForm = z.infer<typeof taskSchema>

function AssignTaskDialog({ disbursement, beneficiaryName, onCreated }: {
  disbursement: SyncedDisbursement; beneficiaryName: string; onCreated: () => void
}) {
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
    defaultValues: { title: `Verify disbursement to ${beneficiaryName}`, assigned_to: "", due_date: "" },
  })
  const mutation = useMutation({
    mutationFn: (d: TaskForm) => TasksService.createTask({
      requestBody: {
        title: d.title, assigned_to: d.assigned_to, due_date: d.due_date || null,
        pdm_disbursement_id: disbursement.id,
        pdm_beneficiary_id: disbursement.beneficiary_id ?? undefined,
      },
    }),
    onSuccess: () => { showSuccessToast("Task assigned"); form.reset(); setOpen(false); onCreated() },
    onError: handleError.bind(showErrorToast),
  })
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-3 w-3 mr-1" />Assign Task
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Assign Verification Task</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => mutation.mutate(d))}>
              <div className="grid gap-4 py-4">
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">UGX {Number(disbursement.amount).toLocaleString()}</span> to <span className="font-medium text-foreground">{beneficiaryName}</span>
                </p>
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
              <DialogFooter>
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

function DisbursementsPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [search, setSearch] = useState("")

  const { data: syncedData, isLoading } = useQuery({
    queryKey: ["synced-disbursements-all"],
    queryFn: () => __request(OpenAPI, {
      method: "GET", url: "/api/v1/pdm/sync/disbursements", query: { limit: "200" },
    }) as Promise<{ data: SyncedDisbursement[] }>,
  })

  const { data: benData } = useQuery({
    queryKey: ["pdm-sync-beneficiaries"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/pdm/sync/beneficiaries", query: { limit: "500" } }) as Promise<{ data: SyncedBeneficiary[] }>,
  })

  const { data: tasksData } = useQuery({
    queryKey: ["pdm-tasks-all"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/tasks/", query: { limit: "500", pdm_only: "true" } }) as Promise<{ data: TaskPublic[] }>,
  })

  const syncMutation = useMutation({
    mutationFn: () => __request(OpenAPI, { method: "POST", url: "/api/v1/pdm/sync/" }),
    onSuccess: () => {
      showSuccessToast("Synced successfully")
      qc.invalidateQueries({ queryKey: ["synced-disbursements-all"] })
    },
    onError: () => showErrorToast("Sync failed"),
  })

  const benMap = new Map((benData?.data ?? []).map((b) => [b.id, b.full_name]))
  const taskByDisb = new Map((tasksData?.data ?? []).filter((t) => t.pdm_disbursement_id).map((t) => [t.pdm_disbursement_id!, t]))

  const disbursements = (syncedData?.data ?? []).filter((d) => {
    if (!search) return true
    const name = benMap.get(d.beneficiary_id ?? "") ?? d.beneficiary_external_id ?? ""
    return name.toLowerCase().includes(search.toLowerCase())
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Disbursements</h2>
        <LoadingButton size="sm" loading={syncMutation.isPending} onClick={() => syncMutation.mutate()} className="!bg-[#22C55E] hover:!bg-green-600 text-white">
                  <RefreshCw className="h-4 w-4 mr-2" />Sync
                </LoadingButton>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search by beneficiary…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : (
        <div className="rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Beneficiary</th>
                <th className="text-left px-4 py-2 font-medium">Amount</th>
                <th className="text-left px-4 py-2 font-medium">Date</th>
                <th className="text-left px-4 py-2 font-medium">Status</th>
                <th className="text-left px-4 py-2 font-medium">Verification</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {disbursements.map((d) => {
                const benName = benMap.get(d.beneficiary_id ?? "") ?? d.beneficiary_external_id ?? "—"
                const task = taskByDisb.get(d.id)
                const vs = d.verification_status ?? "UNVERIFIED"
                const vsStyle = vs === "CONFIRMED" ? "bg-green-100 text-green-700" : vs === "DISPUTED" ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"
                return (
                  <tr key={d.id} className="border-t hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-2 font-medium">{benName}</td>
                    <td className="px-4 py-2">UGX {Number(d.amount).toLocaleString()}</td>
                    <td className="px-4 py-2 text-muted-foreground">{d.disbursement_date ? new Date(d.disbursement_date).toLocaleDateString() : "—"}</td>
                    <td className="px-4 py-2">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[d.status ?? ""] ?? "bg-gray-100 text-gray-700"}`}>
                        {d.status ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${vsStyle}`}>{vs}</span>
                    </td>
                    <td className="px-4 py-2 text-right">
                      {task ? (
                        <Button variant="outline" size="sm" onClick={() => navigate({ to: "/pdm/tasks" })}>
                          <ClipboardList className="h-3 w-3 mr-1" />View Task
                        </Button>
                      ) : (
                        <AssignTaskDialog
                          disbursement={d}
                          beneficiaryName={benName}
                          onCreated={() => qc.invalidateQueries({ queryKey: ["pdm-tasks-all"] })}
                        />
                      )}
                    </td>
                  </tr>
                )
              })}
              {disbursements.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">No synced disbursements. Click "Sync" to import.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
