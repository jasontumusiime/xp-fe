import { useState, useEffect, useCallback } from "react"
import { Bell } from "lucide-react"
import { useWebSocket } from "@/hooks/useWebSocket"
import { OpenAPI } from "@/client/core/OpenAPI"
import { request as __request } from "@/client/core/request"

type AppNotification = {
  id: string
  type: string
  title: string
  message: string
  read: boolean
  created_at: string
}

const NotificationsService = {
  list: () => __request(OpenAPI, { method: "GET", url: "/api/v1/notifications/" }) as Promise<AppNotification[]>,
  markRead: (id: string) => __request(OpenAPI, { method: "POST", url: `/api/v1/notifications/${id}/read` }),
  markAllRead: () => __request(OpenAPI, { method: "POST", url: "/api/v1/notifications/read-all" }),
}

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<AppNotification[]>([])

  const fetch = useCallback(async () => {
    try {
      const data = await NotificationsService.list()
      setNotifications(data)
    } catch {}
  }, [])

  useEffect(() => { fetch() }, [fetch])

  // Refresh when a WebSocket notification arrives
  useWebSocket((msg) => {
    if (msg.type === "notification" || msg.type === "panic") fetch()
  })

  const unread = notifications.filter((n) => !n.read).length

  const handleMarkAllRead = async () => {
    await NotificationsService.markAllRead()
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }

  const handleMarkRead = async (id: string) => {
    await NotificationsService.markRead(id)
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n))
  }

  return (
    <div className="relative flex items-center justify-center">
      <button
        className="relative text-gray-500 hover:text-gray-800 dark:text-muted-foreground dark:hover:text-foreground"
        onClick={() => setOpen((o) => !o)}
      >
        <Bell size={24} />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />

          {/* Dropdown */}
          <div className="absolute right-0 top-8 z-50 w-80 bg-white dark:bg-card border border-gray-200 dark:border-border rounded-xl shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-border">
              <span className="text-sm font-semibold text-gray-800 dark:text-foreground">Notifications</span>
              {unread > 0 && (
                <button
                  className="text-xs text-blue-600 hover:underline"
                  onClick={handleMarkAllRead}
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-gray-100 dark:divide-border">
              {notifications.length === 0 && (
                <p className="px-4 py-6 text-sm text-center text-gray-400">No notifications.</p>
              )}
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`px-4 py-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-muted/20 transition-colors ${!n.read ? "bg-blue-50/50 dark:bg-blue-950/20" : ""}`}
                  onClick={() => handleMarkRead(n.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm ${!n.read ? "font-semibold text-gray-900 dark:text-foreground" : "text-gray-700 dark:text-muted-foreground"}`}>
                      {n.title}
                    </p>
                    {!n.read && <span className="mt-1 h-2 w-2 rounded-full bg-blue-500 shrink-0" />}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-muted-foreground mt-0.5 line-clamp-2">{n.message}</p>
                  <p className="text-[10px] text-gray-400 mt-1">{new Date(n.created_at).toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
