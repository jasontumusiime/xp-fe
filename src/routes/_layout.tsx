import { createFileRoute, redirect } from "@tanstack/react-router"
import { Outlet } from "@tanstack/react-router"
import { useState } from "react"
import { useWebSocket } from "@/hooks/useWebSocket"
import { XpurseSidebar } from "@/components/Sidebar/XpurseSidebar"
import { toast } from "sonner"
import { isLoggedIn } from "@/hooks/useAuth"
import useAuth from "@/hooks/useAuth"
import { NotificationBell } from "@/components/NotificationBell"
import { GpsProvider, useGpsContext } from "@/hooks/useGpsContext"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getInitials, getRoleLabel } from "@/utils"

export const Route = createFileRoute("/_layout")({
  beforeLoad: () => {
    if (!isLoggedIn()) throw redirect({ to: "/login" })
  },
  component: LayoutWrapper,
})

function LayoutWrapper() {
  return (
    <GpsProvider>
      <Layout />
    </GpsProvider>
  )
}


function Layout() {
  const [collapsed, setCollapsed] = useState(false)
  const { updatePosition } = useGpsContext()
  const { user } = useAuth()

  useWebSocket((msg) => {
    if (msg.type === "notification") {
      const fn = msg.level === "danger" ? toast.error : msg.level === "warning" ? toast.warning : toast.info
      fn(msg.message)
    }
    if (msg.type === "panic") {
      toast.error(`🚨 PANIC: ${msg.agent_name}`, { duration: 10000 })
    }
    if (msg.type === "gps") {
      updatePosition(msg)
    }
  })

  return (
    <div className="flex h-screen overflow-hidden bg-[#fefefe] pt-2 pb-2 pl-2 gap-2">
      {collapsed ? (
        /* ── COLLAPSED: sidebar + content share one left-rounded container ── */
        <div className="flex flex-1 overflow-hidden" style={{ borderRadius: "8px 0 0 8px" }}>
          {/* Collapsed sidebar — no separate rounding, part of the same container */}
          <div className="shrink-0 overflow-hidden" style={{ width: 64 }}>
            <XpurseSidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
          </div>
          {/* Content area — flush against sidebar, right edge touches screen */}
          <div className="flex-1 flex flex-col overflow-hidden min-w-0 bg-white dark:bg-card border-t border-r border-b border-gray-200 dark:border-border">
            <header className="h-14 border-b border-gray-200 dark:border-border flex items-center justify-between shrink-0 overflow-hidden">
              <div className="flex items-center h-full">
                {/* Collapsed header: light bg, dark text, no coat of arms */}
                <div className="flex items-center gap-2 bg-white h-full px-4">
                  <span className="text-sm font-bold tracking-wide text-gray-900 whitespace-nowrap">ISO PLATFORM</span>
                </div>
                <button
                  onClick={() => setCollapsed((c) => !c)}
                  className="ml-4 text-gray-500 hover:text-gray-800 dark:text-muted-foreground dark:hover:text-foreground transition-colors p-1"
                  title="Toggle sidebar"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <line x1="3" y1="18" x2="21" y2="18" />
                  </svg>
                </button>
              </div>
              <div className="flex items-center gap-6 px-4">
                <NotificationBell />
                <div className="flex items-center gap-2.5">
                  
                  <Avatar className="size-8" style={{ backgroundColor: "#e6e4e7" }}>
                                      <AvatarImage src="/default-avatar.webp" alt={user?.full_name ?? "User"} />
                                      <AvatarFallback className="bg-zinc-600 text-white text-xs">
                                        {getInitials(user?.full_name || "User")}
                                      </AvatarFallback>
                                    </Avatar>
                  
                  <div className="flex flex-col leading-tight">
                    <span className="text-sm font-semibold text-gray-800 dark:text-foreground">{getRoleLabel(user?.role).title}</span>
                    <span className="text-xs text-gray-500 dark:text-muted-foreground">{getRoleLabel(user?.role).name}</span>
                  </div>
                </div>
              </div>
            </header>
            <main className="flex-1 overflow-y-auto p-6 flex flex-col">
              <Outlet />
            </main>
          </div>
        </div>
      ) : (
        /* ── EXPANDED: sidebar as separate rounded container with gap ── */
        <>
          <div className="rounded-lg overflow-hidden shrink-0 flex flex-col" style={{ width: 240 }}>
            <XpurseSidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
          </div>
          <div
            className="flex-1 flex flex-col overflow-hidden min-w-0 bg-white dark:bg-card border border-gray-200 dark:border-border"
            style={{ borderRadius: "8px 0 0 8px" }}
          >
            <header className="h-14 border-b border-gray-200 dark:border-border flex items-center justify-between shrink-0 rounded-tl-lg overflow-hidden">
              <div className="flex items-center h-full">
                <div className="flex items-center gap-2 bg-[#0D1B2A] h-full px-4">
                  <img src="/coat-of-arms.png" alt="Uganda Coat of Arms" className="h-8 w-auto shrink-0" />
                  <span className="text-sm font-bold tracking-wide text-white whitespace-nowrap">ISO PLATFORM</span>
                </div>
                <button
                  onClick={() => setCollapsed((c) => !c)}
                  className="ml-4 text-gray-500 hover:text-gray-800 dark:text-muted-foreground dark:hover:text-foreground transition-colors p-1"
                  title="Toggle sidebar"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <line x1="3" y1="18" x2="21" y2="18" />
                  </svg>
                </button>
              </div>
              <div className="flex items-center gap-6 px-4">
                <NotificationBell />
                <div className="flex items-center gap-2.5">
                  
                  <Avatar className="size-8" style={{ backgroundColor: "#e6e4e7" }}>
                                      <AvatarImage src="/default-avatar.webp" alt={user?.full_name ?? "User"} />
                                      <AvatarFallback className="bg-zinc-600 text-white text-xs">
                                        {getInitials(user?.full_name || "User")}
                                      </AvatarFallback>
                                    </Avatar>
                  
                  <div className="flex flex-col leading-tight">
                    <span className="text-sm font-semibold text-gray-800 dark:text-foreground">{getRoleLabel(user?.role).title}</span>
                    <span className="text-xs text-gray-500 dark:text-muted-foreground">{getRoleLabel(user?.role).name}</span>
                  </div>
                </div>
              </div>
            </header>
            <main className="flex-1 overflow-y-auto p-6 flex flex-col">
              <Outlet />
            </main>
          </div>
        </>
      )}
    </div>
  )
}

export default Layout
