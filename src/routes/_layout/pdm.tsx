import { createFileRoute, redirect, Outlet, Link, useRouterState } from "@tanstack/react-router"
import { isLoggedIn } from "@/hooks/useAuth"
import { UsersService } from "@/client"
import { cn } from "@/lib/utils"

export const Route = createFileRoute("/_layout/pdm")({
  component: PdmLayout,
  beforeLoad: async () => {
    if (!isLoggedIn()) throw redirect({ to: "/login" })
    const user = await UsersService.readUserMe()
    const ALLOWED = ["HQ_ADMIN", "DG", "RISO", "SISO", "DISO", "GISO"]
    if (!ALLOWED.includes(user.role ?? "")) throw redirect({ to: "/" })
  },
})

const TABS = [
  { label: "Overview", path: "/pdm" },
  { label: "Beneficiaries", path: "/pdm/beneficiaries" },
  { label: "Disbursements", path: "/pdm/disbursements" },
  { label: "Verifications", path: "/pdm/verifications" },
  { label: "Tasks", path: "/pdm/tasks" },
  { label: "Reports", path: "/pdm/reports" },
]

function PdmLayout() {
  const { location } = useRouterState()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Program Monitoring — PDM</h1>
        <p className="text-sm text-muted-foreground mt-1">Parish Development Model — beneficiary tracking and disbursements</p>
      </div>

      {/* Sub-nav tabs */}
      <div className="flex gap-1 border-b border-border">
        {TABS.map((tab) => {
          const active = tab.path === "/pdm"
            ? location.pathname === "/pdm" || location.pathname === "/pdm/"
            : location.pathname.startsWith(tab.path)
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className={cn(
                "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
                active
                  ? "border-[#22C55E] text-[#22C55E]"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </Link>
          )
        })}
      </div>

      <Outlet />
    </div>
  )
}
