import { createFileRoute } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { useState } from "react"
import { Plus, ClipboardList } from "lucide-react"
import { TasksService, UsersService } from "@/client"
import { request as __request } from "@/client/core/request"
import { OpenAPI } from "@/client/core/OpenAPI"
import type { TaskPublic, TaskStatus } from "@/client"
import { Button } from "@/components/ui/button"
import { LoadingButton } from "@/components/ui/loading-button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

export const Route = createFileRoute("/_layout/pdm/tasks")({
  component: PdmTasksPage,
})

const STATUS_BADGE: Record<TaskStatus, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  IN_PROGRESS: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-green-100 text-green-700",
}

type SyncedDisbursement = {
  id: string; amount: number; disbursement_date: string | null; beneficiary_id: string
}
type SyncedBeneficiary = { id: string; full_name: string; national_id: string | null }

const formSchema = z.discriminatedUnion("verify_type", [
  z.object({
    verify_type: z.literal("DISBURSEMENT"),
    title: z.string().min(1, "Required"),
    description: z.string().optional(),
    assigned_to: z.string().min(1, "Required"),
    due_date: z.string().optional(),
    pdm_disbursement_id: z.string().min(1, "Required"),
    pdm_beneficiary_id: z.string().min(1),
  }),
  z.object({
    verify_type: z.literal("BENEFICIARY"),
    title: z.string().min(1, "Required"),
    description: z.string().optional(),
    assigned_to: z.string().min(1, "Required"),
    due_date: z.string().optional(),
    pdm_beneficiary_id: z.string().min(1, "Required"),
    pdm_disbursement_id: z.string().optional(),
  }),
])
type FormData = z.infer<typeof formSchema>

function CreatePdmTaskDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const [verifyType, setVerifyType] = useState<"DISBURSEMENT" | "BENEFICIARY">("DISBURSEMENT")
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const { data: disbData } = useQuery({
    queryKey: ["pdm-sync-disbursements"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/pdm/sync/disbursements", query: { limit: "500" } }) as Promise<{ data: SyncedDisbursement[] }>,
    enabled: open,
  })
  const { data: benData } = useQuery({
    queryKey: ["pdm-sync-beneficiaries"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/pdm/sync/beneficiaries", query: { limit: "500" } }) as Promise<{ data: SyncedBeneficiary[] }>,
    enabled: open,
  })
  const { data: usersData } = useQuery({
    queryKey: ["agents"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
    enabled: open,
  })

  const benMap = new Map((benData?.data ?? []).map((b) => [b.id, b]))
  const agents = (usersData?.data ?? []).filter((u) => u.role === "AGENT")

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { verify_type: "DISBURSEMENT", title: "", description: "", assigned_to: "", pdm_disbursement_id: "", pdm_beneficiary_id: "", due_date: "" },
  })

  const mutation = useMutation({
    mutationFn: (d: FormData) => TasksService.createTask({
      requestBody: {
        title: d.title,
        description: d.description || null,
        assigned_to: d.assigned_to,
        due_date: d.due_date || null,
        pdm_disbursement_id: d.verify_type === "DISBURSEMENT" ? d.pdm_disbursement_id : undefined,
        pdm_beneficiary_id: d.pdm_beneficiary_id || undefined,
      },
    }),
    onSuccess: () => { showSuccessToast("Task created"); form.reset(); setOpen(false); onCreated() },
    onError: handleError.bind(showErrorToast),
  })

  const switchType = (type: "DISBURSEMENT" | "BENEFICIARY") => {
    setVerifyType(type)
    form.reset({ verify_type: type, title: "", description: "", assigned_to: "", pdm_disbursement_id: "", pdm_beneficiary_id: "", due_date: "" })
  }

  return (
    <>
      <Button className="bg-[#22C55E] hover:bg-green-600 text-white" onClick={() => setOpen(true)}>
        <Plus className="mr-1.5 h-4 w-4" />Assign Verification Task
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Assign Verification Task</DialogTitle></DialogHeader>
          {/* Type toggle */}
          <div className="flex rounded-lg border overflow-hidden">
            {(["DISBURSEMENT", "BENEFICIARY"] as const).map((t) => (
              <button key={t} type="button"
                onClick={() => switchType(t)}
                className={`flex-1 py-1.5 text-sm font-medium transition-colors ${verifyType === t ? "bg-[#22C55E] text-white" : "text-muted-foreground hover:bg-muted"}`}>
                {t.charAt(0) + t.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => mutation.mutate(d))}>
              <div className="grid gap-4 py-2">
                {verifyType === "DISBURSEMENT" ? (
                  <FormField control={form.control} name="pdm_disbursement_id" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Disbursement *</FormLabel>
                      <Select onValueChange={(v) => {
                        field.onChange(v)
                        const disb = disbData?.data.find((d) => d.id === v)
                        if (disb) {
                          form.setValue("pdm_beneficiary_id", disb.beneficiary_id)
                          if (!form.getValues("title")) {
                            const ben = benMap.get(disb.beneficiary_id)
                            form.setValue("title", `Verify disbursement to ${ben?.full_name ?? "beneficiary"}`)
                          }
                        }
                      }} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select disbursement…" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {(disbData?.data ?? []).map((d) => {
                            const ben = benMap.get(d.beneficiary_id)
                            return (
                              <SelectItem key={d.id} value={d.id}>
                                {ben?.full_name ?? "Unknown"} — UGX {Number(d.amount).toLocaleString()}
                                {d.disbursement_date ? ` (${new Date(d.disbursement_date).toLocaleDateString()})` : ""}
                              </SelectItem>
                            )
                          })}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                ) : (
                  <FormField control={form.control} name="pdm_beneficiary_id" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Beneficiary *</FormLabel>
                      <Select onValueChange={(v) => {
                        field.onChange(v)
                        const ben = benMap.get(v)
                        if (ben && !form.getValues("title")) {
                          form.setValue("title", `Verify beneficiary: ${ben.full_name}`)
                        }
                      }} value={field.value}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select beneficiary…" /></SelectTrigger></FormControl>
                        <SelectContent>
                          {(benData?.data ?? []).map((b) => (
                            <SelectItem key={b.id} value={b.id}>
                              {b.full_name}{b.national_id ? ` (${b.national_id})` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                )}
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem><FormLabel>Task Title *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea rows={2} {...field} /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="assigned_to" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Assign to Agent *</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select agent…" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {agents.map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name ?? u.email}</SelectItem>)}
                      </SelectContent>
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
                <LoadingButton type="submit" loading={mutation.isPending}>Create Task</LoadingButton>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  )
}

function PdmTasksPage() {
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "ALL">("ALL")

  const { data, isLoading } = useQuery({
    queryKey: ["pdm-tasks", statusFilter],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/tasks/", query: { limit: "200", pdm_only: "true", ...(statusFilter !== "ALL" ? { status: statusFilter } : {}) } }) as Promise<{ data: TaskPublic[] }>,
  })

  const { data: benData } = useQuery({
    queryKey: ["pdm-sync-beneficiaries"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/pdm/sync/beneficiaries", query: { limit: "500" } }) as Promise<{ data: SyncedBeneficiary[] }>,
  })
  const { data: disbData } = useQuery({
    queryKey: ["pdm-sync-disbursements"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/pdm/sync/disbursements", query: { limit: "500" } }) as Promise<{ data: SyncedDisbursement[] }>,
  })
  const { data: usersData } = useQuery({
    queryKey: ["users-lookup"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
  })

  const benMap = new Map((benData?.data ?? []).map((b) => [b.id, b]))
  const disbMap = new Map((disbData?.data ?? []).map((d) => [d.id, d]))
  const userMap = new Map((usersData?.data ?? []).map((u) => [u.id, u.full_name ?? u.email]))

  const advanceMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      TasksService.updateTask({ taskId: id, requestBody: { status } }),
    onSuccess: () => { showSuccessToast("Task updated"); qc.invalidateQueries({ queryKey: ["pdm-tasks"] }) },
    onError: handleError.bind(showErrorToast),
  })

  const STATUSES: TaskStatus[] = ["PENDING", "IN_PROGRESS", "COMPLETED"]
  const tasks: TaskPublic[] = data?.data ?? []

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">PDM Verification Tasks</h2>
          <p className="text-xs text-muted-foreground">Tasks assigned to agents to verify beneficiaries and disbursements on the ground</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as TaskStatus | "ALL")}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              {STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}
            </SelectContent>
          </Select>
          <CreatePdmTaskDialog onCreated={() => qc.invalidateQueries({ queryKey: ["pdm-tasks"] })} />
        </div>
      </div>

      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : (
        <div className="rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Type</th>
                <th className="text-left px-4 py-2 font-medium">Beneficiary</th>
                <th className="text-left px-4 py-2 font-medium">Disbursement</th>
                <th className="text-left px-4 py-2 font-medium">Task</th>
                <th className="text-left px-4 py-2 font-medium">Assigned To</th>
                <th className="text-left px-4 py-2 font-medium">Status</th>
                <th className="text-left px-4 py-2 font-medium">Due</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => {
                const disb = t.pdm_disbursement_id ? disbMap.get(t.pdm_disbursement_id) : null
                const ben = t.pdm_beneficiary_id ? benMap.get(t.pdm_beneficiary_id) : null
                const nextStatus: TaskStatus | null = t.status === "PENDING" ? "IN_PROGRESS" : t.status === "IN_PROGRESS" ? "COMPLETED" : null
                const isBenOnly = t.pdm_beneficiary_id && !t.pdm_disbursement_id
                return (
                  <tr key={t.id} className="border-t hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-2">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${isBenOnly ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                        {isBenOnly ? "Beneficiary" : "Disbursement"}
                      </span>
                    </td>
                    <td className="px-4 py-2 font-medium">{ben?.full_name ?? "—"}</td>
                    <td className="px-4 py-2 text-muted-foreground">
                      {disb ? `UGX ${Number(disb.amount).toLocaleString()}` : "—"}
                    </td>
                    <td className="px-4 py-2">{t.title}</td>
                    <td className="px-4 py-2 text-muted-foreground">{userMap.get(t.assigned_to) ?? "—"}</td>
                    <td className="px-4 py-2">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[t.status]}`}>
                        {t.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-muted-foreground">
                      {t.due_date ? new Date(t.due_date).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {nextStatus && (
                        <LoadingButton variant="outline" size="sm" loading={advanceMutation.isPending}
                          onClick={() => advanceMutation.mutate({ id: t.id, status: nextStatus })}>
                          → {nextStatus.replace("_", " ")}
                        </LoadingButton>
                      )}
                    </td>
                  </tr>
                )
              })}
              {tasks.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  No PDM tasks yet. Assign a verification task to get started.
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
