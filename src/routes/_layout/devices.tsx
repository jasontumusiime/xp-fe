import { createFileRoute, redirect } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { useState } from "react"
import { Plus, Trash2, ShieldAlert, Phone } from "lucide-react"

import { type DevicePublic, UsersService, GeographicalService } from "@/client"
import useAuth, { isLoggedIn } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { LoadingButton } from "@/components/ui/loading-button"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"
import { OpenAPI } from "@/client/core/OpenAPI"
import { request as __request } from "@/client/core/request"

const DevicesService = {
  listDevices: () => __request(OpenAPI, { method: "GET", url: "/api/v1/devices/" }) as Promise<DevicesPublic>,
  createDevice: (body: DeviceCreate) => __request(OpenAPI, { method: "POST", url: "/api/v1/devices/", body, mediaType: "application/json" }) as Promise<DevicePublic>,
  deleteDevice: (id: string) => __request(OpenAPI, { method: "DELETE", url: `/api/v1/devices/${id}` }),
  issueCommand: (userId: string, command: string) =>
    __request(OpenAPI, { method: "POST", url: `/api/v1/devices/agent/${userId}/command`, body: { command }, mediaType: "application/json" }) as Promise<DeviceCommandRecord>,
  listCommands: (userId: string) =>
    __request(OpenAPI, { method: "GET", url: `/api/v1/devices/agent/${userId}/commands` }) as Promise<DeviceCommandRecord[]>,
  callAgent: (userId: string) =>
    __request(OpenAPI, { method: "POST", url: `/api/v1/comms/call-agent/${userId}` }),
}

type DeviceCreate = { serial_number: string; model: string; assigned_to?: string | null }
type DevicesPublic = { data: DevicePublic[]; count: number }
type DeviceCommandRecord = { id: string; command: string; status: string; created_at: string; issued_by: string }

const STATUS_COLOR: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-700",
  DELIVERED: "bg-blue-100 text-blue-700",
  ACKNOWLEDGED: "bg-green-100 text-green-700",
}

const DESTRUCTIVE_COMMANDS = ["WIPE", "DISABLE"]

function CallAgentButton({ userId, agentName }: { userId: string; agentName: string }) {
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const mutation = useMutation({
    mutationFn: () => DevicesService.callAgent(userId),
    onSuccess: () => showSuccessToast(`Calling ${agentName}…`),
    onError: () => showErrorToast("Call failed. Check AT_CALLER_ID config."),
  })
  return (
    <button
      className="text-gray-300 hover:text-green-500 transition-colors ml-2"
      title={`Call ${agentName}`}
      disabled={mutation.isPending}
      onClick={() => mutation.mutate()}
    >
      <Phone size={15} />
    </button>
  )
}

function DeviceControlPanel({ device, agentName }: { device: DevicePublic; agentName: string }) {
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState<string | null>(null)
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const { data: history, isLoading: histLoading } = useQuery({
    queryKey: ["device-commands", device.assigned_to],
    queryFn: () => DevicesService.listCommands(device.assigned_to!),
    enabled: open && !!device.assigned_to,
  })

  const cmdMutation = useMutation({
    mutationFn: (command: string) => DevicesService.issueCommand(device.assigned_to!, command),
    onSuccess: (_, command) => {
      showSuccessToast(`Command "${command}" sent`)
      setConfirm(null)
      qc.invalidateQueries({ queryKey: ["device-commands", device.assigned_to] })
    },
    onError: handleError.bind(showErrorToast),
  })

  const COMMANDS = [
    { label: "Force Logout", value: "LOGOUT", variant: "outline" as const, className: "border-orange-300 text-orange-700 hover:bg-orange-50" },
    { label: "Disable App", value: "DISABLE", variant: "outline" as const, className: "border-red-300 text-red-700 hover:bg-red-50" },
    { label: "Enable App", value: "ENABLE", variant: "outline" as const, className: "border-green-300 text-green-700 hover:bg-green-50" },
    { label: "Wipe Data", value: "WIPE", variant: "outline" as const, className: "border-red-500 text-red-700 hover:bg-red-50 font-semibold" },
  ]

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <button className="text-gray-300 hover:text-blue-500 transition-colors ml-2" title="Device Control">
            <ShieldAlert size={15} />
          </button>
        </SheetTrigger>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto px-8">
          <SheetHeader className="pb-4 border-b">
            <SheetTitle>Device Control — {agentName}</SheetTitle>
            <p className="text-xs text-muted-foreground font-mono">{device.serial_number}</p>
          </SheetHeader>

          <div className="mt-8 space-y-4 px-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Send Command</p>
            <div className="grid grid-cols-2 gap-3">
              {COMMANDS.map((cmd) => (
                <Button
                  key={cmd.value}
                  variant={cmd.variant}
                  className={`h-11 ${cmd.className}`}
                  disabled={cmdMutation.isPending}
                  onClick={() => DESTRUCTIVE_COMMANDS.includes(cmd.value) ? setConfirm(cmd.value) : cmdMutation.mutate(cmd.value)}
                >
                  {cmd.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="mt-10 space-y-4 px-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Command History</p>
            {histLoading && <p className="text-sm text-muted-foreground py-2">Loading…</p>}
            {!histLoading && (!history || history.length === 0) && (
              <p className="text-sm text-muted-foreground py-2">No commands issued yet.</p>
            )}
            <div className="space-y-2.5">
              {(history ?? []).map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm">
                  <span className="font-medium">{c.command}</span>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLOR[c.status] ?? "bg-gray-100 text-gray-600"}`}>
                      {c.status}
                    </span>
                    <span className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Confirmation dialog for destructive commands */}
      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Confirm: {confirm}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {confirm === "WIPE"
              ? "This will permanently delete all local app data on the device. This cannot be undone."
              : "This will lock the agent out of the app. They will see a suspension screen until you send ENABLE."}
          </p>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
            <LoadingButton
              loading={cmdMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => confirm && cmdMutation.mutate(confirm)}
            >
              Confirm
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export const Route = createFileRoute("/_layout/devices")({
  component: DevicesPage,
  beforeLoad: async () => {
    if (!isLoggedIn()) throw redirect({ to: "/login" })
    const user = await UsersService.readUserMe()
    const ALLOWED = ["HQ_ADMIN", "DG", "RISO", "SISO", "DISO", "GISO"]
    if (!ALLOWED.includes(user.role ?? "")) throw redirect({ to: "/" })
  },
})

const formSchema = z.object({
  serial_number: z.string().min(1, "Required"),
  model: z.string().min(1, "Required"),
  assigned_to: z.string().optional(),
})
type FormData = z.infer<typeof formSchema>

function AddDeviceDialog() {
  const [open, setOpen] = useState(false)
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
    enabled: open,
  })
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { serial_number: "", model: "", assigned_to: "" },
  })
  const mutation = useMutation({
    mutationFn: (data: FormData) => DevicesService.createDevice({ serial_number: data.serial_number, model: data.model, assigned_to: data.assigned_to || null }),
    onSuccess: () => { showSuccessToast("Device added"); form.reset(); setOpen(false); qc.invalidateQueries({ queryKey: ["devices"] }) },
    onError: handleError.bind(showErrorToast),
  })
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-[#22C55E] hover:bg-green-600 text-white"><Plus className="mr-1.5 h-4 w-4" />Add Device</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Add Device</DialogTitle></DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((d) => mutation.mutate(d))}>
            <div className="grid gap-4 py-4">
              <FormField control={form.control} name="serial_number" render={({ field }) => (
                <FormItem><FormLabel>Serial Number *</FormLabel><FormControl><Input placeholder="ZTC27-001" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="model" render={({ field }) => (
                <FormItem><FormLabel>Model *</FormLabel><FormControl><Input placeholder="Zebra TC27" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="assigned_to" render={({ field }) => (
                <FormItem>
                  <FormLabel>Assign To Agent</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Unassigned (optional)" /></SelectTrigger></FormControl>
                    <SelectContent>
                      {users?.data.filter((u) => u.role === "AGENT").map((u) => (
                        <SelectItem key={u.id} value={u.id}>{u.full_name ?? u.email}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
            </div>
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
              <LoadingButton type="submit" loading={mutation.isPending}>Save</LoadingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function DevicesPage() {
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const { user } = useAuth()
  const isAdmin = user?.role === "HQ_ADMIN"

  const { data, isLoading } = useQuery({
    queryKey: ["devices"],
    queryFn: DevicesService.listDevices,
  })

  const { data: usersData } = useQuery({
    queryKey: ["users"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
  })

  const { data: parishesData } = useQuery({
    queryKey: ["geo-parishes"],
    queryFn: () => GeographicalService.listParishes(),
  })

  const userMap = Object.fromEntries((usersData?.data ?? []).map((u) => [u.id, u]))
  const parishMap = Object.fromEntries((parishesData?.data ?? []).map((p) => [p.id, p.name]))

  const deleteMutation = useMutation({
    mutationFn: (id: string) => DevicesService.deleteDevice(id),
    onSuccess: () => { showSuccessToast("Device removed"); qc.invalidateQueries({ queryKey: ["devices"] }) },
    onError: handleError.bind(showErrorToast),
  })

  const devices = data?.data ?? []
  const online = devices.filter((d) => d.status === "ONLINE").length
  const offline = devices.filter((d) => d.status === "OFFLINE").length
  const total = devices.length
  const pct = (n: number) => total > 0 ? `${Math.round((n / total) * 100)}%` : "0%"

  return (
    <div className="space-y-5">
      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Devices", value: total, color: "text-gray-800 dark:text-foreground" },
          { label: "Online", value: `${online} (${pct(online)})`, color: "text-green-600" },
          { label: "Offline", value: `${offline} (${pct(offline)})`, color: "text-red-500" },
          { label: "Unassigned", value: devices.filter((d) => !d.assigned_to).length, color: "text-amber-600" },
        ].map((k) => (
          <div key={k.label} className="bg-white dark:bg-card border border-gray-200 dark:border-border rounded-xl p-5 shadow-sm">
            <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">{k.label}</p>
            <p className={`text-2xl font-bold mt-1 ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-card border border-gray-200 dark:border-border rounded-xl shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-border">
          <h2 className="font-semibold text-gray-800 dark:text-foreground">Registered Devices</h2>
          {isAdmin && <AddDeviceDialog />}
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 dark:bg-muted/30 border-b border-gray-200 dark:border-border">
              {["Serial Number", "Model", "Assigned Agent", "Parish", "Status", "Last Seen", ""].map((h) => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400 text-sm">Loading…</td></tr>}
            {devices.map((device) => {
              const agent = device.assigned_to ? userMap[device.assigned_to] : null
              const agentName = agent?.full_name ?? agent?.email ?? "Unknown"
              return (
                <tr key={device.id} className="border-t border-gray-100 dark:border-border hover:bg-gray-50 dark:hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs text-gray-700 dark:text-foreground">{device.serial_number}</td>
                  <td className="px-4 py-3 text-gray-700 dark:text-foreground">{device.model}</td>
                  <td className="px-4 py-3 text-gray-700 dark:text-foreground">
                    {device.assigned_to
                      ? agentName
                      : <span className="text-gray-300">Unassigned</span>}
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-muted-foreground">
                    {device.assigned_to && userMap[device.assigned_to]?.geographical_id
                      ? (parishMap[userMap[device.assigned_to].geographical_id!] ?? "—")
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${device.status === "ONLINE" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${device.status === "ONLINE" ? "bg-green-500" : "bg-red-500"}`} />
                      {device.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400">
                    {device.last_seen ? new Date(device.last_seen).toLocaleString() : "Never"}
                  </td>
                  <td className="px-4 py-3 text-right flex items-center justify-end">
                    {device.assigned_to && (
                      <>
                        <CallAgentButton userId={device.assigned_to} agentName={agentName} />
                        <DeviceControlPanel device={device} agentName={agentName} />
                      </>
                    )}
                    {isAdmin && (
                      <button
                        className="text-gray-300 hover:text-red-500 transition-colors ml-2"
                        onClick={() => deleteMutation.mutate(device.id)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
            {!isLoading && devices.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400 text-sm">No devices registered.</td></tr>
            )}
          </tbody>
        </table>
        {data && <p className="px-4 py-2 text-xs text-gray-400 border-t border-gray-100 dark:border-border">{data.count} total devices</p>}
      </div>
    </div>
  )
}

