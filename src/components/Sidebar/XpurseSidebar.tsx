import {
  BarChart3, Bell, FileText, LayoutDashboard,
  Map, Smartphone, Tag, Terminal, Users, Wallet,
  ChevronDown, CheckCircle, DollarSign, ClipboardList,
  LogOut, Settings,
} from "lucide-react"
import { Link, useRouterState, useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import useAuth from "@/hooks/useAuth"
import { cn } from "@/lib/utils"
import { getRoleLabel } from "@/utils"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

type NavItem = { icon: React.ElementType; label: string; path: string }
type NavSection = { title: string; items: NavItem[]; group?: NavGroup }
type NavGroup = { icon: React.ElementType; label: string; prefix: string; items: NavItem[] }

const ADMIN_ROLES = ["HQ_ADMIN", "DG", "RISO", "SISO", "DISO", "GISO"]
const DEVICE_ROLES = ["HQ_ADMIN", "DG", "RISO", "SISO", "DISO", "GISO"]

const PDM_SUBITEMS: NavItem[] = [
  { icon: LayoutDashboard, label: "Overview", path: "/pdm" },
  { icon: Users, label: "Beneficiaries", path: "/pdm/beneficiaries" },
  { icon: DollarSign, label: "Disbursements", path: "/pdm/disbursements" },
  { icon: CheckCircle, label: "Verifications", path: "/pdm/verifications" },
  { icon: ClipboardList, label: "Tasks", path: "/pdm/tasks" },
  { icon: FileText, label: "Reports", path: "/pdm/reports" },
]

function getSections(role: string | null | undefined): NavSection[] {
  const sections: NavSection[] = []
  if (role && ADMIN_ROLES.includes(role)) {
    sections.push({
      title: "Intelligence Operations",
      items: [
        { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
        { icon: FileText, label: "Reports", path: "/reports" },
        { icon: Terminal, label: "Tasks", path: "/tasks" },
        { icon: Map, label: "Live Map", path: "/map" },
        { icon: Bell, label: "Alerts & Incidents", path: "/alerts" },
      ],
    })
    sections.push({
      title: "Program Monitoring",
      items: [],
      group: { icon: BarChart3, label: "PDM Monitoring", prefix: "/pdm", items: PDM_SUBITEMS },
    })
  }
  if (role && DEVICE_ROLES.includes(role)) {
    sections.push({
      title: "Device Management",
      items: [{ icon: Smartphone, label: "Devices", path: "/devices" }],
    })
  }
  if (role === "HQ_ADMIN") {
    sections.push({
      title: "Administration",
      items: [
        { icon: Users, label: "Users", path: "/admin/users" },
        { icon: Map, label: "Locations", path: "/admin/locations" },
        { icon: Tag, label: "Categories", path: "/admin/categories" },
        { icon: Wallet, label: "Audit Logs", path: "/admin/audit-logs" },
      ],
    })
  }
  return sections
}

interface XpurseSidebarProps {
  collapsed: boolean
  onToggle: () => void
}

function NavGroupItem({ group, collapsed, pathname }: { group: NavGroup; collapsed: boolean; pathname: string }) {
  const isActive = pathname.startsWith(group.prefix)
  const [open, setOpen] = useState(isActive)

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            to={group.prefix}
            className={cn(
              "flex items-center justify-center rounded-lg transition-colors p-2.5",
              isActive ? "bg-[#22C55E] text-white font-medium" : "text-white/65 hover:bg-white/10 hover:text-white"
            )}
          >
            <group.icon size={16} className="shrink-0" />
          </Link>
        </TooltipTrigger>
        <TooltipContent side="right" className="text-xs">{group.label}</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-colors",
          isActive ? "text-white" : "text-white/65 hover:bg-white/10 hover:text-white"
        )}
      >
        <group.icon size={16} className="shrink-0" />
        <span className="flex-1 text-left">{group.label}</span>
        <ChevronDown size={14} className={cn("transition-transform", open ? "rotate-180" : "")} />
      </button>
      {open && (
        <ul className="mt-0.5 ml-4 pl-3 border-l border-white/10 space-y-0.5">
          {group.items.map((item) => {
            const active = item.path === group.prefix
              ? pathname === group.prefix || pathname === `${group.prefix}/`
              : pathname.startsWith(item.path)
            return (
              <li key={item.path}>
                <Link
                  to={item.path}
                  className={cn(
                    "flex items-center gap-3 px-3 py-1.5 text-sm rounded-lg transition-colors",
                    active ? "bg-[#22C55E] text-white font-medium" : "text-white/65 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <item.icon size={14} className="shrink-0" />
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function XpurseSidebar({ collapsed }: XpurseSidebarProps) {
  const { user, logout } = useAuth()
  const role = user?.role
  const sections = getSections(role)
  const { location } = useRouterState()
  const navigate = useNavigate()

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          "flex h-full flex-col bg-[#0D1B2A] text-white shrink-0 transition-all duration-200",
          collapsed ? "w-16" : "w-60"
        )}
      >
        {/* Logo */}
        {collapsed ? (
          <div className="flex items-center justify-center border-b border-white/10 h-14 shrink-0">
            <img src="/coat-of-arms.png" alt="Uganda Coat of Arms" className="h-8 w-auto" />
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center border-b border-white/10 py-4 px-4 shrink-0 text-center gap-1">
            <img src="/coat-of-arms.png" alt="Uganda Coat of Arms" className="h-12 w-auto" />
            <span className="text-sm font-bold tracking-widest uppercase text-white mt-1">ISO PLATFORM</span>
            <span className="text-[9px] font-semibold tracking-widest uppercase text-white/50 leading-tight">INTEGRATED INTELLIGENCE &<br />ACCOUNTABILITY PLATFORM</span>
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-4 sidebar-scroll">
          {sections.map((section) => (
            <div key={section.title}>
              {!collapsed && (
                <p className="px-2 mb-1.5 text-[9px] font-semibold text-white/30 tracking-widest uppercase">
                  {section.title}
                </p>
              )}
              {collapsed && section.title !== sections[0].title && <div className="border-t border-white/10 my-2" />}
              <ul className="space-y-0.5">
                {/* Expandable group (e.g. PDM) */}
                {section.group && (
                  <li>
                    <NavGroupItem group={section.group} collapsed={collapsed} pathname={location.pathname} />
                  </li>
                )}
                {section.items.map((item) => {
                  const active = location.pathname === item.path || location.pathname.startsWith(item.path + "/")
                  const activeClass = "bg-[#1D4ED8] text-white font-medium"
                  const linkEl = (
                    <Link
                      to={item.path}
                      className={cn(
                        "flex items-center rounded-lg transition-colors",
                        collapsed ? "justify-center p-2.5" : "gap-3 px-3 py-2 text-sm",
                        active
                          ? activeClass
                          : "text-white/65 hover:bg-white/10 hover:text-white"
                      )}
                    >
                      <item.icon size={16} className="shrink-0" />
                      {!collapsed && item.label}
                    </Link>
                  )
                  return (
                    <li key={item.path}>
                      {collapsed ? (
                        <Tooltip>
                          <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                          <TooltipContent side="right" className="text-xs">{item.label}</TooltipContent>
                        </Tooltip>
                      ) : linkEl}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* User footer */}
        <div className="border-t border-white/10 px-2 py-3 space-y-2">
          {collapsed ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex justify-center w-full cursor-pointer">
                  <div className="h-8 w-8 rounded-full overflow-hidden border border-white/20 shrink-0">
                    <img src="/default-avatar.webp" alt={user?.full_name ?? "User"} className="h-full w-full object-cover" />
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="end" className="w-48">
                <DropdownMenuLabel className="font-normal">
                  <p className="text-sm font-semibold">{getRoleLabel(role).title}</p>
                  <p className="text-xs text-muted-foreground">{getRoleLabel(role).name}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate({ to: "/settings" })}>
                  <Settings className="mr-2 h-4 w-4" />Account
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-red-500 focus:text-red-500">
                  <LogOut className="mr-2 h-4 w-4" />Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              {/* Persona tile with dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 transition-colors">
                    <div className="h-9 w-9 rounded-full overflow-hidden border border-white/20 shrink-0">
                      <img src="/default-avatar.webp" alt={user?.full_name ?? "User"} className="h-full w-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <p className="text-sm font-semibold text-white leading-tight truncate">{getRoleLabel(role).title}</p>
                      <p className="text-[11px] text-white/50 truncate">{getRoleLabel(role).name}</p>
                    </div>
                    <ChevronDown size={14} className="text-white/40 shrink-0" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="right" align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-full overflow-hidden border shrink-0">
                        <img src="/default-avatar.webp" alt={user?.full_name ?? "User"} className="h-full w-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{getRoleLabel(role).title}</p>
                        <p className="text-xs text-muted-foreground truncate">{getRoleLabel(role).name}</p>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate({ to: "/settings" })}>
                    <Settings className="mr-2 h-4 w-4" />Account
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={logout} className="text-red-500 focus:text-red-500">
                    <LogOut className="mr-2 h-4 w-4" />Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Copyright tile */}
              <div className="flex items-center gap-3 px-3 py-2 rounded-lg border border-white/15 bg-white/5">
                <img src="/uganda-flag.svg" alt="Uganda" className="h-5 w-7 shrink-0 rounded-sm object-cover" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-white/80 leading-tight">Government of Uganda</p>
                  <p className="text-[10px] text-white/40">© {new Date().getFullYear()} All rights reserved</p>
                </div>
              </div>
            </>
          )}
        </div>
      </aside>
    </TooltipProvider>
  )
}
