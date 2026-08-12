import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"
import { isLoggedIn } from "@/hooks/useAuth"
import { UsersService } from "@/client"

export const Route = createFileRoute("/_layout/admin")({
  beforeLoad: async () => {
    if (!isLoggedIn()) throw redirect({ to: "/login" })
    const user = await UsersService.readUserMe()
    if (user.role !== "HQ_ADMIN") throw redirect({ to: "/dashboard" })
  },
  component: () => <Outlet />,
})
