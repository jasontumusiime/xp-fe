import { AxiosError } from "axios"
import type { ApiError } from "./client"

function extractErrorMessage(err: ApiError): string {
  if (err instanceof AxiosError) {
    return err.message
  }

  const errDetail = (err.body as any)?.detail
  if (Array.isArray(errDetail) && errDetail.length > 0) {
    return errDetail[0].msg
  }
  return errDetail || "Something went wrong."
}

export const handleError = function (
  this: (msg: string) => void,
  err: ApiError,
) {
  const errorMessage = extractErrorMessage(err)
  this(errorMessage)
}

export const getInitials = (name: string): string => {
  return name
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
}

export const ROLE_LABELS: Record<string, { title: string; name: string }> = {
  HQ_ADMIN: { title: "HQ Admin",   name: "Headquarters Administrator" },
  DG:       { title: "DG Admin",   name: "Director General" },
  RISO:     { title: "RISO Admin", name: "Regional ISO" },
  SISO:     { title: "SISO Admin", name: "Sector ISO" },
  DISO:     { title: "DISO Admin", name: "District ISO" },
  GISO:     { title: "GISO Admin", name: "Gombolola ISO" },
  AGENT:    { title: "Agent",      name: "Field Agent" },
}

export const getRoleLabel = (role?: string | null) =>
  ROLE_LABELS[role ?? ""] ?? { title: role ?? "", name: "" }
