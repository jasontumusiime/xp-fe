import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Search, ExternalLink } from "lucide-react"
import { ReportsService, TasksService, UsersService } from "@/client"
import { request as __request } from "@/client/core/request"
import { OpenAPI } from "@/client/core/OpenAPI"
import type { ReportPublic, ReportStatus, ReportUpdate, TaskPublic } from "@/client"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { LoadingButton } from "@/components/ui/loading-button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

export const Route = createFileRoute("/_layout/pdm/verifications")({
  component: VerificationsPage,
})

type SyncedDisbursement = {
  id: string; amount: number; currency: string
  disbursement_date: string | null; beneficiary_id: string
  verification_status: string; status: string | null
}
type SyncedBeneficiary = { id: string; full_name: string; national_id: string | null; district?: string; parish?: string }
type DisbForDialog = { id: string; amount: number; beneficiary_id: string; full_name: string; national_id: string | null }

const VERIFICATION_BADGE: Record<string, string> = {
  UNVERIFIED: "bg-gray-100 text-gray-700",
  CONFIRMED: "bg-green-100 text-green-700",
  DISPUTED: "bg-red-100 text-red-700",
}

const REPORT_STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  SUBMITTED: "bg-blue-100 text-blue-700",
  REVIEW: "bg-amber-100 text-amber-700",
  ESCALATED: "bg-red-100 text-red-700",
  CLOSED: "bg-green-100 text-green-700",
}

const TASK_STATUS_COLORS: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  IN_PROGRESS: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-green-100 text-green-700",
}

const REPORT_STATUSES: ReportStatus[] = ["DRAFT", "SUBMITTED", "REVIEW", "ESCALATED", "CLOSED"]

// ── Review Report Dialog ───────────────────────────────────

function ReviewReportDialog({ report, onDone }: { report: ReportPublic; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [status, setStatus] = useState<ReportStatus>(report.status)
  const [outcome, setOutcome] = useState<string>(report.outcome ?? "")

  const mutation = useMutation({
    mutationFn: (body: ReportUpdate) => ReportsService.updateReport({ reportId: report.id, requestBody: body }),
    onSuccess: () => { showSuccessToast("Report updated"); setOpen(false); onDone() },
    onError: handleError.bind(showErrorToast),
  })

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>Review</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Review Report</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm font-medium">{report.title}</p>
            <p className="text-xs text-muted-foreground">{report.description}</p>
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Select value={status} onValueChange={(v) => setStatus(v as ReportStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REPORT_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {status === "CLOSED" && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Outcome *</label>
                <Select value={outcome} onValueChange={setOutcome}>
                  <SelectTrigger><SelectValue placeholder="Select outcome…" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CONFIRMED">CONFIRMED — verified on ground</SelectItem>
                    <SelectItem value="DISPUTED">DISPUTED — could not verify</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <LoadingButton
              loading={mutation.isPending}
              disabled={status === "CLOSED" && !outcome}
              onClick={() => mutation.mutate({ status, outcome: outcome || null })}
            >
              Save
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ── Assign Disbursement Task Dialog ────────────────────────

const disbTaskSchema = z.object({
  title: z.string().min(1, "Required"),
  description: z.string().optional(),
  assigned_to: z.string().min(1, "Required"),
  due_date: z.string().optional(),
})
type DisbTaskForm = z.infer<typeof disbTaskSchema>

function AssignDisbTaskDialog({ disb, onCreated }: { disb: DisbForDialog; onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const { data: usersData } = useQuery({
    queryKey: ["agents"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
    enabled: open,
  })
  const agents = (usersData?.data ?? []).filter((u) => u.role === "AGENT")

  const form = useForm<DisbTaskForm>({
    resolver: zodResolver(disbTaskSchema),
    defaultValues: {
      title: `Verify disbursement to ${disb.full_name}`,
      description: "",
      assigned_to: "",
      due_date: "",
    },
  })

  const mutation = useMutation({
    mutationFn: (d: DisbTaskForm) => TasksService.createTask({
      requestBody: {
        title: d.title,
        description: d.description || null,
        assigned_to: d.assigned_to,
        due_date: d.due_date || null,
        pdm_disbursement_id: disb.id,
        pdm_beneficiary_id: disb.beneficiary_id,
      },
    }),
    onSuccess: () => {
      showSuccessToast("Task assigned")
      setOpen(false)
      onCreated()
      navigate({ to: "/pdm/tasks" })
    },
    onError: handleError.bind(showErrorToast),
  })

  return (
    <>
      <Button variant="ghost" size="sm" className="text-xs h-7 px-2" onClick={() => setOpen(true)}>
        + Assign task
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Assign Disbursement Verification Task</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => mutation.mutate(d))}>
              <div className="grid gap-4 py-4">
                <p className="text-sm text-muted-foreground">
                  Disbursement to: <span className="font-medium text-foreground">{disb.full_name}</span>
                  {disb.national_id && <span className="ml-2 text-xs">({disb.national_id})</span>}
                  <span className="ml-2 font-medium text-foreground">UGX {Number(disb.amount).toLocaleString()}</span>
                </p>
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem><FormLabel>Task Title *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea rows={3} {...field} /></FormControl></FormItem>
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
              <DialogFooter>
                <DialogClose asChild><Button variant="outline" type="button">Cancel</Button></DialogClose>
                <LoadingButton type="submit" loading={mutation.isPending}>Assign Task</LoadingButton>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ── Assign Beneficiary Task Dialog ─────────────────────────

const benTaskSchema = z.object({
  title: z.string().min(1, "Required"),
  description: z.string().optional(),
  assigned_to: z.string().min(1, "Required"),
  due_date: z.string().optional(),
})
type BenTaskForm = z.infer<typeof benTaskSchema>

function AssignBenTaskDialog({ beneficiary, onCreated }: { beneficiary: SyncedBeneficiary; onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const { data: usersData } = useQuery({
    queryKey: ["agents"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
    enabled: open,
  })
  const agents = (usersData?.data ?? []).filter((u) => u.role === "AGENT")

  const form = useForm<BenTaskForm>({
    resolver: zodResolver(benTaskSchema),
    defaultValues: {
      title: `Verify beneficiary: ${beneficiary.full_name}`,
      description: "",
      assigned_to: "",
      due_date: "",
    },
  })

  const mutation = useMutation({
    mutationFn: (d: BenTaskForm) => TasksService.createTask({
      requestBody: {
        title: d.title,
        description: d.description || null,
        assigned_to: d.assigned_to,
        due_date: d.due_date || null,
        pdm_beneficiary_id: beneficiary.id,
      },
    }),
    onSuccess: () => { showSuccessToast("Task assigned"); setOpen(false); onCreated(); navigate({ to: "/pdm/tasks" }) },
    onError: handleError.bind(showErrorToast),
  })

  return (
    <>
      <Button variant="ghost" size="sm" className="text-xs h-7 px-2" onClick={() => setOpen(true)}>
        + Assign task
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Assign Beneficiary Verification Task</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => mutation.mutate(d))}>
              <div className="grid gap-4 py-4">
                <p className="text-sm text-muted-foreground">
                  Beneficiary: <span className="font-medium text-foreground">{beneficiary.full_name}</span>
                  {beneficiary.national_id && <span className="ml-2 text-xs">({beneficiary.national_id})</span>}
                </p>
                <FormField control={form.control} name="title" render={({ field }) => (
                  <FormItem><FormLabel>Task Title *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="description" render={({ field }) => (
                  <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea rows={3} {...field} /></FormControl></FormItem>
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
              <DialogFooter>
                <DialogClose asChild><Button variant="outline" type="button">Cancel</Button></DialogClose>
                <LoadingButton type="submit" loading={mutation.isPending}>Assign Task</LoadingButton>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ── Main Page ──────────────────────────────────────────────

function VerificationsPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [search, setSearch] = useState("")
  const [vsFilter, setVsFilter] = useState<string>("ALL")
  const [typeTab, setTypeTab] = useState<"DISBURSEMENTS" | "BENEFICIARIES">("DISBURSEMENTS")

  const { data: disbData, isLoading: disbLoading } = useQuery({
    queryKey: ["pdm-sync-disbursements"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/pdm/sync/disbursements", query: { limit: "500" } }) as Promise<{ data: SyncedDisbursement[] }>,
  })
  const { data: benData, isLoading: benLoading } = useQuery({
    queryKey: ["pdm-sync-beneficiaries"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/pdm/sync/beneficiaries", query: { limit: "500" } }) as Promise<{ data: SyncedBeneficiary[] }>,
  })
  const { data: reportsData } = useQuery({
    queryKey: ["pdm-reports-all"],
    queryFn: () => ReportsService.listReports({ limit: 500, programType: "PDM" }),
  })
  const { data: tasksData } = useQuery({
    queryKey: ["pdm-tasks-all"],
    queryFn: () => __request(OpenAPI, { method: "GET", url: "/api/v1/tasks/", query: { limit: "500", pdm_only: "true" } }) as Promise<{ data: TaskPublic[] }>,
  })
  const { data: usersData } = useQuery({
    queryKey: ["users-lookup"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
  })

  const benMap = new Map((benData?.data ?? []).map((b) => [b.id, b]))
  const userMap = new Map((usersData?.data ?? []).map((u) => [u.id, u.full_name ?? u.email]))

  // Index reports and tasks by disbursement id and beneficiary id
  const reportsByDisb = new Map<string, ReportPublic>()
  const reportsByBen = new Map<string, ReportPublic>()
  for (const r of reportsData?.data ?? []) {
    if (r.pdm_disbursement_id) reportsByDisb.set(r.pdm_disbursement_id, r)
    if (r.pdm_beneficiary_id && !r.pdm_disbursement_id) reportsByBen.set(r.pdm_beneficiary_id, r)
  }
  const tasksByDisb = new Map<string, { id: string; title: string; status: string; assigned_to: string }>()
  const tasksByBen = new Map<string, { id: string; title: string; status: string; assigned_to: string }>()
  for (const t of tasksData?.data ?? []) {
    if (t.pdm_disbursement_id) tasksByDisb.set(t.pdm_disbursement_id, t)
    if (t.pdm_beneficiary_id && !t.pdm_disbursement_id) tasksByBen.set(t.pdm_beneficiary_id, t)
  }

  const disbursements = (disbData?.data ?? []).filter((d) => {
    const ben = benMap.get(d.beneficiary_id)
    const matchesSearch = !search || ben?.full_name.toLowerCase().includes(search.toLowerCase()) || ben?.national_id?.includes(search)
    const matchesVs = vsFilter === "ALL" || d.verification_status === vsFilter
    return matchesSearch && matchesVs
  })

  const beneficiaries = (benData?.data ?? []).filter((b) => {
    const matchesSearch = !search || b.full_name.toLowerCase().includes(search.toLowerCase()) || b.national_id?.includes(search)
    return matchesSearch
  })

  const VS_TABS = ["ALL", "UNVERIFIED", "CONFIRMED", "DISPUTED"]
  const isLoading = typeTab === "DISBURSEMENTS" ? disbLoading : benLoading

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["pdm-reports-all"] })
    qc.invalidateQueries({ queryKey: ["pdm-sync-disbursements"] })
    qc.invalidateQueries({ queryKey: ["pdm-tasks-all"] })
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Verifications</h2>
        <p className="text-xs text-muted-foreground">Field verification status for disbursements and beneficiaries</p>
      </div>

      {/* Type tabs */}
      <div className="flex gap-1 border-b border-border">
        {(["DISBURSEMENTS", "BENEFICIARIES"] as const).map((tab) => (
          <button key={tab} onClick={() => setTypeTab(tab)}
            className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-px transition-colors ${typeTab === tab ? "border-[#22C55E] text-[#22C55E]" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {tab.charAt(0) + tab.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* Verification status filter — only for disbursements */}
      {typeTab === "DISBURSEMENTS" && (
        <div className="flex gap-1 border-b border-border">
          {VS_TABS.map((tab) => (
            <button key={tab} onClick={() => setVsFilter(tab)}
              className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${vsFilter === tab ? "border-[#22C55E] text-[#22C55E]" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              {tab === "ALL" ? "All" : tab.charAt(0) + tab.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search by name or national ID…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : typeTab === "DISBURSEMENTS" ? (
        /* ── Disbursement verifications ── */
        <div className="rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Beneficiary</th>
                <th className="text-left px-4 py-2 font-medium">National ID</th>
                <th className="text-left px-4 py-2 font-medium">Amount</th>
                <th className="text-left px-4 py-2 font-medium">Disbursed</th>
                <th className="text-left px-4 py-2 font-medium">Verification</th>
                <th className="text-left px-4 py-2 font-medium">Task</th>
                <th className="text-left px-4 py-2 font-medium">Report</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {disbursements.map((d) => {
                const ben = benMap.get(d.beneficiary_id)
                const task = tasksByDisb.get(d.id)
                const report = reportsByDisb.get(d.id)
                return (
                  <tr key={d.id} className="border-t hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-2 font-medium">{ben?.full_name ?? "—"}</td>
                    <td className="px-4 py-2 text-muted-foreground">{ben?.national_id ?? "—"}</td>
                    <td className="px-4 py-2">UGX {Number(d.amount).toLocaleString()}</td>
                    <td className="px-4 py-2 text-muted-foreground">
                      {d.disbursement_date ? new Date(d.disbursement_date).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-2">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${VERIFICATION_BADGE[d.verification_status] ?? VERIFICATION_BADGE.UNVERIFIED}`}>
                        {d.verification_status}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      {task ? (
                        <div className="space-y-0.5">
                          <p className="text-xs font-medium truncate max-w-[140px]">{task.title}</p>
                          <p className="text-xs text-muted-foreground">{userMap.get(task.assigned_to) ?? "—"} · <span className={`inline-flex rounded-full px-1.5 py-0 text-[10px] font-medium ${TASK_STATUS_COLORS[task.status] ?? ""}`}>{task.status.replace("_", " ")}</span></p>
                        </div>
                      ) : ben ? (
                        <AssignDisbTaskDialog
                          disb={{ id: d.id, amount: d.amount, beneficiary_id: d.beneficiary_id, full_name: ben.full_name, national_id: ben.national_id ?? null }}
                          onCreated={invalidate}
                        />
                      ) : null}
                    </td>
                    <td className="px-4 py-2">
                      {report ? (
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${REPORT_STATUS_COLORS[report.status]}`}>
                            {report.status}
                          </span>
                          {report.outcome && <span className="text-xs text-muted-foreground">({report.outcome})</span>}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">No report</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {report && report.status !== "CLOSED" && (
                        <ReviewReportDialog report={report} onDone={invalidate} />
                      )}
                      {report && (
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 ml-1"
                          onClick={() => navigate({ to: "/pdm/reports" })}>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
              {disbursements.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">No disbursements found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* ── Beneficiary verifications ── */
        <div className="rounded-xl border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-2 font-medium">Beneficiary</th>
                <th className="text-left px-4 py-2 font-medium">National ID</th>
                <th className="text-left px-4 py-2 font-medium">District</th>
                <th className="text-left px-4 py-2 font-medium">Parish</th>
                <th className="text-left px-4 py-2 font-medium">Task</th>
                <th className="text-left px-4 py-2 font-medium">Report</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {beneficiaries.map((b) => {
                const task = tasksByBen.get(b.id)
                const report = reportsByBen.get(b.id)
                return (
                  <tr key={b.id} className="border-t hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-2 font-medium">{b.full_name}</td>
                    <td className="px-4 py-2 text-muted-foreground">{b.national_id ?? "—"}</td>
                    <td className="px-4 py-2 text-muted-foreground">{b.district ?? "—"}</td>
                    <td className="px-4 py-2 text-muted-foreground">{b.parish ?? "—"}</td>
                    <td className="px-4 py-2">
                      {task ? (
                        <div className="space-y-0.5">
                          <p className="text-xs font-medium truncate max-w-[140px]">{task.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {userMap.get(task.assigned_to) ?? "—"} · <span className={`inline-flex rounded-full px-1.5 py-0 text-[10px] font-medium ${TASK_STATUS_COLORS[task.status] ?? ""}`}>{task.status.replace("_", " ")}</span>
                          </p>
                        </div>
                      ) : (
                        <AssignBenTaskDialog beneficiary={b} onCreated={invalidate} />
                      )}
                    </td>
                    <td className="px-4 py-2">
                      {report ? (
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${REPORT_STATUS_COLORS[report.status]}`}>
                            {report.status}
                          </span>
                          {report.outcome && <span className="text-xs text-muted-foreground">({report.outcome})</span>}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">No report</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {report && report.status !== "CLOSED" && (
                        <ReviewReportDialog report={report} onDone={invalidate} />
                      )}
                      {report && (
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 ml-1"
                          onClick={() => navigate({ to: "/pdm/reports" })}>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
              {beneficiaries.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">No beneficiaries found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
