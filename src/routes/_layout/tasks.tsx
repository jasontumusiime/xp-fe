import { createFileRoute, redirect } from "@tanstack/react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { useRef, useState } from "react"
import { Plus, Paperclip, X } from "lucide-react"

import { TasksService, UsersService, type TaskStatus, type TaskPublic } from "@/client"
import { OpenAPI } from "@/client/core/OpenAPI"
import { isLoggedIn } from "@/hooks/useAuth"
import { Button } from "@/components/ui/button"
import { LoadingButton } from "@/components/ui/loading-button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

const API_URL = (OpenAPI.BASE ?? "").replace(/\/$/, "")
function mediaUrl(url: string) { return url.startsWith("http") ? url : `${API_URL}${url}` }

function AttachmentsDialog({ task }: { task: TaskPublic }) {
  const [open, setOpen] = useState(false)
  const hasAny = task.photo_url || task.video_url || task.voice_url || task.document_url
  if (!hasAny) return null
  const icons = [task.photo_url && "📷", task.video_url && "🎬", task.voice_url && "🎙️", task.document_url && "📄"].filter(Boolean)
  return (
    <>
      <button onClick={() => setOpen(true)} className="text-sm text-muted-foreground hover:text-foreground transition-colors" title="View attachments">
        {icons.join(" ")}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Attachments — {task.title}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3 py-2 text-sm">
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">📷 Photo</span>
              {task.photo_url ? (
                <>
                  <img src={mediaUrl(task.photo_url)} alt="Photo" className="w-full max-h-40 object-cover rounded-md border"
                    onError={(e) => { e.currentTarget.style.display = "none"; (e.currentTarget.nextElementSibling as HTMLElement | null)?.removeAttribute("hidden") }} />
                  <a hidden href={mediaUrl(task.photo_url)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline text-xs">View Photo</a>
                </>
              ) : <p className="text-xs text-muted-foreground italic">Not provided</p>}
            </div>
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">🎬 Video</span>
              {task.video_url
                ? <a href={mediaUrl(task.video_url)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline text-xs block">Download Video</a>
                : <p className="text-xs text-muted-foreground italic">Not provided</p>}
            </div>
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">🎙️ Voice</span>
              {task.voice_url
                ? <audio controls src={mediaUrl(task.voice_url)} className="w-full h-8" />
                : <p className="text-xs text-muted-foreground italic">Not provided</p>}
            </div>
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">📄 Document</span>
              {task.document_url
                ? <a href={mediaUrl(task.document_url)} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline text-xs block">Download Document</a>
                : <p className="text-xs text-muted-foreground italic">Not provided</p>}
            </div>
          </div>
          <DialogFooter><DialogClose asChild><Button variant="outline">Close</Button></DialogClose></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

export const Route = createFileRoute("/_layout/tasks")({
  component: TasksPage,
  beforeLoad: async () => {
    if (!isLoggedIn()) throw redirect({ to: "/login" })
    const user = await UsersService.readUserMe()
    const ALLOWED = ["HQ_ADMIN", "DG", "RISO", "SISO", "DISO", "GISO"]
    if (!ALLOWED.includes(user.role ?? "")) throw redirect({ to: "/" })
  },
})

const STATUS_BADGE: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-700",
  IN_PROGRESS: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-green-100 text-green-700",
}
const STATUSES: TaskStatus[] = ["PENDING", "IN_PROGRESS", "COMPLETED"]

type AttachmentType = "photo" | "video" | "voice" | "document"
const ATTACHMENT_ACCEPT: Record<AttachmentType, string> = {
  photo: "image/jpeg,image/png,image/webp",
  video: "video/mp4,video/quicktime,video/avi",
  voice: "audio/m4a,audio/mpeg,audio/wav,audio/aac",
  document: "application/pdf,.doc,.docx",
}

async function uploadAttachment(file: File, mediaType: AttachmentType): Promise<string> {
  const form = new FormData()
  form.append("file", file)
  const res = await fetch(`${OpenAPI.BASE}/api/v1/tasks/upload?media_type=${mediaType}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${typeof OpenAPI.TOKEN === "function" ? await OpenAPI.TOKEN({ method: "GET", url: "" }) : OpenAPI.TOKEN}` },
    body: form,
  })
  if (!res.ok) throw new Error("Upload failed")
  const json = await res.json()
  return json.url as string
}

const formSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  assigned_to: z.string().min(1, "Assignee required"),
  due_date: z.string().optional(),
})
type FormData = z.infer<typeof formSchema>

function CreateTaskDialog() {
  const [open, setOpen] = useState(false)
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [attachments, setAttachments] = useState<Partial<Record<AttachmentType, File>>>({})
  const [uploading, setUploading] = useState(false)
  const fileRefs = {
    photo: useRef<HTMLInputElement>(null),
    video: useRef<HTMLInputElement>(null),
    voice: useRef<HTMLInputElement>(null),
    document: useRef<HTMLInputElement>(null),
  }

  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
    enabled: open,
  })

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { title: "", description: "", assigned_to: "", due_date: "" },
  })

  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      setUploading(true)
      const urls: Partial<Record<AttachmentType, string>> = {}
      for (const [type, file] of Object.entries(attachments) as [AttachmentType, File][]) {
        urls[type] = await uploadAttachment(file, type)
      }
      setUploading(false)
      return TasksService.createTask({
        requestBody: {
          title: data.title,
          description: data.description || null,
          assigned_to: data.assigned_to,
          due_date: data.due_date || null,
          photo_url: urls.photo ?? null,
          video_url: urls.video ?? null,
          voice_url: urls.voice ?? null,
          document_url: urls.document ?? null,
        },
      })
    },
    onSuccess: () => {
      showSuccessToast("Task created")
      form.reset()
      setAttachments({})
      setOpen(false)
      qc.invalidateQueries({ queryKey: ["tasks"] })
    },
    onError: (e) => { setUploading(false); handleError.bind(showErrorToast)(e as any) },
  })

  const attachmentTypes: { type: AttachmentType; label: string }[] = [
    { type: "photo", label: "📷 Photo" },
    { type: "video", label: "🎬 Video" },
    { type: "voice", label: "🎙️ Voice" },
    { type: "document", label: "📄 Doc" },
  ]

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setAttachments({}) }}>
      <DialogTrigger asChild>
        <Button className="bg-[#22C55E] hover:bg-green-600 text-white"><Plus className="mr-1.5 h-4 w-4" />Create Task</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Create Task</DialogTitle></DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((d) => mutation.mutate(d))}>
            <div className="grid gap-4 py-4">
              <FormField control={form.control} name="title" render={({ field }) => (
                <FormItem><FormLabel>Title *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="description" render={({ field }) => (
                <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea rows={3} {...field} /></FormControl></FormItem>
              )} />
              <FormField control={form.control} name="assigned_to" render={({ field }) => (
                <FormItem>
                  <FormLabel>Assign To *</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Select agent" /></SelectTrigger></FormControl>
                    <SelectContent>
                      {users?.data.filter((u) => u.role === "AGENT").map((u) => (
                        <SelectItem key={u.id} value={u.id}>{u.full_name ?? u.email}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="due_date" render={({ field }) => (
                <FormItem><FormLabel>Due Date</FormLabel><FormControl><Input type="datetime-local" {...field} /></FormControl></FormItem>
              )} />

              {/* Attachments */}
              <div className="space-y-2">
                <p className="text-sm font-medium flex items-center gap-1.5"><Paperclip className="h-3.5 w-3.5" />Attachments</p>
                <div className="flex gap-2 flex-wrap">
                  {attachmentTypes.map(({ type, label }) => (
                    <div key={type}>
                      <input
                        ref={fileRefs[type]}
                        type="file"
                        accept={ATTACHMENT_ACCEPT[type]}
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) setAttachments((prev) => ({ ...prev, [type]: file }))
                        }}
                      />
                      {attachments[type] ? (
                        <div className="flex items-center gap-1 text-xs bg-green-50 border border-green-200 rounded px-2 py-1">
                          <span className="truncate max-w-[80px]">{attachments[type]!.name}</span>
                          <button type="button" onClick={() => setAttachments((prev) => { const n = { ...prev }; delete n[type]; return n })}>
                            <X className="h-3 w-3 text-red-400" />
                          </button>
                        </div>
                      ) : (
                        <Button type="button" variant="outline" size="sm" className="text-xs h-7"
                          onClick={() => fileRefs[type].current?.click()}>
                          {label}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
              <LoadingButton type="submit" loading={mutation.isPending || uploading}>
                {uploading ? "Uploading…" : "Save"}
              </LoadingButton>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function TasksPage() {
  const qc = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const [tab, setTab] = useState<"ALL" | TaskStatus>("ALL")

  const { data, isLoading } = useQuery({
    queryKey: ["tasks", tab],
    queryFn: () => TasksService.listTasks({ limit: 200, status: tab === "ALL" ? undefined : tab }),
  })

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      TasksService.updateTask({ taskId: id, requestBody: { status } }),
    onSuccess: () => { showSuccessToast("Status updated"); qc.invalidateQueries({ queryKey: ["tasks"] }) },
    onError: handleError.bind(showErrorToast),
  })

  const tasks = data?.data ?? []

  const tabs: { key: "ALL" | TaskStatus; label: string }[] = [
    { key: "ALL", label: "All Tasks" },
    { key: "PENDING", label: "Pending" },
    { key: "IN_PROGRESS", label: "In Progress" },
    { key: "COMPLETED", label: "Completed" },
  ]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-1 border-b border-gray-200 dark:border-border">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                tab === t.key
                  ? "border-[#22C55E] text-[#22C55E]"
                  : "border-transparent text-gray-500 hover:text-gray-700 dark:text-muted-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <CreateTaskDialog />
      </div>

      <div className="bg-white dark:bg-card border border-gray-200 dark:border-border rounded-xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 dark:bg-muted/30 border-b border-gray-200 dark:border-border">
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Title</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Status</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Attachments</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Due Date</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">Created</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400 text-sm">Loading…</td></tr>
            )}
            {tasks.map((task) => {
              const nextIdx = STATUSES.indexOf(task.status) + 1
              const next = nextIdx < STATUSES.length ? STATUSES[nextIdx] : null
              return (
                <tr key={task.id} className="border-t border-gray-100 dark:border-border hover:bg-gray-50 dark:hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800 dark:text-foreground">{task.title}</p>
                    {task.description && <p className="text-xs text-gray-400 mt-0.5 truncate max-w-xs">{task.description}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[task.status]}`}>
                      {task.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3"><AttachmentsDialog task={task} /></td>
                  <td className="px-4 py-3 text-sm text-gray-500">
                    {task.due_date ? new Date(task.due_date).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-400">
                    {task.created_at ? new Date(task.created_at).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {next && (
                      <button
                        className="text-xs text-blue-500 hover:text-blue-700 font-medium"
                        onClick={() => updateStatus.mutate({ id: task.id, status: next })}
                      >
                        → {next.replace("_", " ")}
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
            {!isLoading && tasks.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400 text-sm">No tasks found.</td></tr>
            )}
          </tbody>
        </table>
        {data && <p className="px-4 py-2 text-xs text-gray-400 border-t border-gray-100 dark:border-border">{data.count} total tasks</p>}
      </div>
    </div>
  )
}
