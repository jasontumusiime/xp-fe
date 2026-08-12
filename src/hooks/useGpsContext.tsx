import { createContext, useContext, useState, type ReactNode } from "react"

export type AgentPos = { agent_id: string; lat: number; lng: number; recorded_at: string }

type GpsContextType = {
  positions: Map<string, AgentPos>
  updatePosition: (pos: AgentPos) => void
}

const GpsContext = createContext<GpsContextType>({
  positions: new Map(),
  updatePosition: () => {},
})

export function GpsProvider({ children }: { children: ReactNode }) {
  const [positions, setPositions] = useState<Map<string, AgentPos>>(new Map())

  const updatePosition = (pos: AgentPos) => {
    setPositions((prev) => {
      const next = new Map(prev)
      next.set(pos.agent_id, pos)
      return next
    })
  }

  return <GpsContext.Provider value={{ positions, updatePosition }}>{children}</GpsContext.Provider>
}

export const useGpsContext = () => useContext(GpsContext)
