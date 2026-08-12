import { createFileRoute } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { UsersService, GeographicalService } from "@/client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { UserActionsMenu } from "@/components/Admin/UserActionsMenu"
import AddUser from "@/components/Admin/AddUser"
import { Phone, Search } from "lucide-react"

export const Route = createFileRoute("/_layout/admin/users")({ component: AdminUsers })

const ROLE_BADGE: Record<string, string> = {
  HQ_ADMIN: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  DG: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  RISO: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300",
  SISO: "bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300",
  DISO: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  GISO: "bg-lime-100 text-lime-800 dark:bg-lime-900/30 dark:text-lime-300",
  AGENT: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300",
}

function AdminUsers() {
  const [search, setSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState("ALL")

  const { data, isLoading } = useQuery({
    queryKey: ["users"],
    queryFn: () => UsersService.readUsers({ limit: 500 }),
  })

  const { data: regions } = useQuery({ queryKey: ["geo-regions"], queryFn: () => GeographicalService.listRegions() })
  const { data: sectors } = useQuery({ queryKey: ["geo-sectors"], queryFn: () => GeographicalService.listSectors() })
  const { data: districts } = useQuery({ queryKey: ["geo-districts"], queryFn: () => GeographicalService.listDistricts() })
  const { data: parishes } = useQuery({ queryKey: ["geo-parishes"], queryFn: () => GeographicalService.listParishes() })

  const geoMap: Record<string, string> = Object.fromEntries([
    ...(regions?.data ?? []).map((g) => [g.id, g.name]),
    ...(sectors?.data ?? []).map((g: { id: string; name: string }) => [g.id, g.name]),
    ...(districts?.data ?? []).map((g) => [g.id, g.name]),
    ...(parishes?.data ?? []).map((g) => [g.id, g.name]),
  ])

  const users = (data?.data ?? []).filter((u) => {
    const matchesSearch =
      !search ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.full_name ?? "").toLowerCase().includes(search.toLowerCase())
    const matchesRole = roleFilter === "ALL" || u.role === roleFilter
    return matchesSearch && matchesRole
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Users</h1>
        <AddUser />
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search by name or email…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Roles</SelectItem>
            {["HQ_ADMIN", "DG", "RISO", "SISO", "DISO", "GISO", "AGENT"].map((r) => (
              <SelectItem key={r} value={r}>{r}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left px-4 py-2 font-medium">Name</th>
              <th className="text-left px-4 py-2 font-medium">Email</th>
              <th className="text-left px-4 py-2 font-medium">Phone</th>
              <th className="text-left px-4 py-2 font-medium">Role</th>
              <th className="text-left px-4 py-2 font-medium">Location</th>
              <th className="text-left px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">Loading…</td></tr>
            )}
            {users.map((u) => (
              <tr key={u.id} className="border-t hover:bg-muted/30 transition-colors">
                <td className="px-4 py-2 font-medium">{u.full_name ?? "—"}</td>
                <td className="px-4 py-2 text-muted-foreground">{u.email}</td>
                <td className="px-4 py-2">
                  {u.phone_number ? (
                    <Button variant="ghost" size="sm" className="h-7 gap-1 text-xs px-2" asChild>
                      <a href={`tel:${u.phone_number}`}>
                        <Phone size={12} />
                        {u.phone_number}
                      </a>
                    </Button>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-4 py-2">
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${ROLE_BADGE[u.role ?? "AGENT"] ?? ""}`}>
                    {u.role ?? "AGENT"}
                  </span>
                </td>
                <td className="px-4 py-2 text-muted-foreground text-xs">
                  {u.geographical_id ? (geoMap[u.geographical_id] ?? "—") : "—"}
                </td>
                <td className="px-4 py-2">
                  <Badge variant={u.status === "ACTIVE" ? "default" : "secondary"}>
                    {u.status ?? "ACTIVE"}
                  </Badge>
                </td>
                <td className="px-4 py-2 text-right">
                  <UserActionsMenu user={u} />
                </td>
              </tr>
            ))}
            {!isLoading && users.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">No users found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">{data?.count ?? 0} total users</p>
    </div>
  )
}
