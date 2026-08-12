import { useEffect, useRef, useCallback } from "react"
import { OpenAPI } from "@/client"

type WsMessage =
  | { type: "gps"; agent_id: string; lat: number; lng: number; recorded_at: string }
  | { type: "notification"; message: string; level: string }
  | { type: "panic"; agent_id: string; agent_name: string; lat: number; lng: number }
  | { type: "device_command"; device_id: string; agent_id: string | null; command: string }
  | { type: "new_alert"; count: number }

export function useWebSocket(onMessage: (msg: WsMessage) => void) {
  const wsRef = useRef<WebSocket | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onMessageRef = useRef(onMessage)
  const activeRef = useRef(true)
  onMessageRef.current = onMessage

  const connect = useCallback(() => {
    if (!activeRef.current) return
    const token = localStorage.getItem("access_token")
    if (!token) return

    const base = (OpenAPI.BASE ?? "http://localhost:8000").replace(/^http/, "ws")
    const ws = new WebSocket(`${base}/api/v1/ws?token=${token}`)
    wsRef.current = ws

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data) as WsMessage
        onMessageRef.current(msg)
      } catch {}
    }

    ws.onclose = () => {
      if (!activeRef.current) return
      timerRef.current = setTimeout(connect, 3000)
    }
  }, [])

  useEffect(() => {
    activeRef.current = true
    connect()
    return () => {
      activeRef.current = false
      if (timerRef.current) clearTimeout(timerRef.current)
      wsRef.current?.close()
    }
  }, [connect])
}
