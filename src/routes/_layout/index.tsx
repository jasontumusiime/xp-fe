import { createFileRoute, redirect } from "@tanstack/react-router"
import { UsersService } from "@/client"

export const Route = createFileRoute("/_layout/")({
  beforeLoad: async () => {
    try {
      const user = await UsersService.readUserMe()
      const role = user.role as string | undefined

      if (role === "AGENT") {
        // Agents should use the mobile app
        return // stay on index, component handles the message
      }
      if (role === "HQ_ADMIN") {
        throw redirect({ to: "/dashboard" })
      }
      // All operational admin roles → intelligence dashboard
      throw redirect({ to: "/dashboard" })
    } catch (e) {
      if (e instanceof Response || (e as any)?.isRedirect) throw e
      // If /users/me fails, stay on index
    }
  },
  component: AgentMessage,
})

function AgentMessage() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="text-center space-y-2">
        <h2 className="text-xl font-semibold">Field Agent Account</h2>
        <p className="text-muted-foreground">
          This web dashboard is for command staff only.
          <br />
          Please use the <strong>Xpurse Agent mobile app</strong>.
        </p>
      </div>
    </div>
  )
}
