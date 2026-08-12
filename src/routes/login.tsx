import { zodResolver } from "@hookform/resolvers/zod"
import { createFileRoute, Link as RouterLink, redirect } from "@tanstack/react-router"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { ClipboardList, Radio, BarChart3 } from "lucide-react"

import type { Body_login_login_access_token as AccessToken } from "@/client"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/ui/password-input"
import useAuth, { isLoggedIn } from "@/hooks/useAuth"

const formSchema = z.object({
  username: z.string().min(1, { message: "Phone number is required" }),
  password: z.string().min(1, { message: "Password is required" }),
}) satisfies z.ZodType<AccessToken>

type FormData = z.infer<typeof formSchema>

export const Route = createFileRoute("/login")({
  component: Login,
  beforeLoad: () => {
    if (isLoggedIn()) throw redirect({ to: "/dashboard" })
  },
  head: () => ({ meta: [{ title: "Sign In — Xpurse Intelligence Platform" }] }),
})

const FEATURES = [
  { icon: Radio,         color: "#EF4444", label: "Real-time Alerts",     desc: "ML-powered hotspot & incident detection across Uganda." },
  { icon: ClipboardList, color: "#22C55E", label: "Intelligence Reports", desc: "Full evidence lifecycle with photo, voice & document attachments." },
  { icon: BarChart3,     color: "#F59E0B", label: "PDM Monitoring",       desc: "Verify Parish Development Model disbursements on the ground." },
]

const STATS = [
  { value: "135+", label: "Districts" },
  { value: "PDM",  label: "Programme" },
  { value: "24/7", label: "Coverage" },
]

function Login() {
  const { loginMutation } = useAuth()
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    mode: "onBlur",
    criteriaMode: "all",
    defaultValues: { username: "", password: "" },
  })

  return (
    <div className="min-h-screen bg-[#0D1B2A] flex flex-col lg:flex-row">

      {/* ── Left panel — hero / marketing ── */}
      <div className="relative flex-1 flex flex-col justify-between p-8 lg:p-12 overflow-hidden">

        {/* Ambient glows */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-32 -left-32 w-[500px] h-[500px] bg-[#22C55E]/10 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-[#3B82F6]/10 rounded-full blur-3xl" />
          <div className="absolute top-1/2 left-1/3 w-64 h-64 bg-[#8B5CF6]/8 rounded-full blur-3xl" />
        </div>

        {/* Subtle grid overlay */}
        <div className="absolute inset-0 pointer-events-none"
          style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.02) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.02) 1px,transparent 1px)", backgroundSize: "40px 40px" }} />

        {/* Top bar */}
        <div className="relative flex items-center gap-3 z-10">
          <div className="h-9 w-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
            <img src="/coat-of-arms.png" alt="Coat of Arms" className="h-6 w-6 object-contain" />
          </div>
          <div>
            <p className="text-white font-bold tracking-wide text-sm leading-none">XPURSE</p>
            <p className="text-white/35 text-[10px] uppercase tracking-widest leading-tight">Intelligence Platform</p>
          </div>
          <div className="ml-auto hidden sm:flex items-center gap-1.5 text-[10px] text-white/30 border border-white/10 rounded-full px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E] animate-pulse" />
            CLASSIFIED SYSTEM
          </div>
        </div>

        {/* Hero text */}
        <div className="relative z-10 mt-12 lg:mt-0">
          <p className="text-[#22C55E] text-xs font-semibold uppercase tracking-[0.25em] mb-3">Government of Uganda · ISO</p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white leading-tight tracking-tight">
            Integrated Intelligence<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#22C55E] to-[#06B6D4]">
              & Accountability Platform
            </span>
          </h1>
          <p className="mt-4 text-white/50 text-sm leading-relaxed max-w-md">
            Real-time intelligence reporting, GPS tracking, PDM programme monitoring,
            and hierarchical command for field officers across Uganda.
          </p>

          {/* Stats row */}
          <div className="mt-8 grid grid-cols-3 gap-3 max-w-sm">
            {STATS.map((s) => (
              <div key={s.label} className="text-center bg-white/[0.04] border border-white/10 rounded-xl py-2.5">
                <p className="text-lg font-bold text-[#22C55E] leading-none">{s.value}</p>
                <p className="text-[10px] text-white/40 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Feature grid */}
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-lg">
            {FEATURES.map(({ icon: Icon, color, label, desc }) => (
              <div key={label} className="bg-white/[0.03] border border-white/10 rounded-xl p-3 hover:bg-white/[0.06] transition-colors group">
                <div className="h-7 w-7 rounded-lg flex items-center justify-center mb-2"
                  style={{ background: `${color}18`, border: `1px solid ${color}28` }}>
                  <Icon className="h-3.5 w-3.5" style={{ color }} />
                </div>
                <p className="text-white text-xs font-semibold leading-tight">{label}</p>
                <p className="text-white/35 text-[10px] mt-0.5 leading-tight line-clamp-2">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right panel — login form ── */}
      <div className="w-full lg:w-[420px] flex items-center justify-center p-8 lg:p-12 bg-[#0a1520] border-l border-white/[0.06]">
        <div className="w-full max-w-sm space-y-7">

          {/* Form header */}
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-white">Secure Access</h2>
            <p className="text-white/40 text-sm">Authorised personnel only</p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit((d) => { if (!loginMutation.isPending) loginMutation.mutate(d) })} className="space-y-4">
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-white/60 text-xs uppercase tracking-wider">Phone Number</FormLabel>
                    <FormControl>
                      <Input
                        data-testid="email-input"
                        placeholder="0700 000 000"
                        type="text"
                        className="bg-white/[0.06] border-white/15 text-white placeholder:text-white/20 focus-visible:ring-[#22C55E] focus-visible:border-[#22C55E]/50 h-11"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs text-red-400" />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between">
                      <FormLabel className="text-white/60 text-xs uppercase tracking-wider">Password</FormLabel>
                      <RouterLink to="/recover-password" className="text-xs text-[#22C55E]/80 hover:text-[#22C55E] transition-colors">
                        Forgot?
                      </RouterLink>
                    </div>
                    <FormControl>
                      <PasswordInput
                        data-testid="password-input"
                        placeholder="••••••••"
                        className="bg-white/[0.06] border-white/15 text-white placeholder:text-white/20 focus-visible:ring-[#22C55E] focus-visible:border-[#22C55E]/50 h-11"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className="text-xs text-red-400" />
                  </FormItem>
                )}
              />

              <button
                type="submit"
                disabled={loginMutation.isPending}
                className="w-full h-11 bg-[#22C55E] hover:bg-[#16a34a] disabled:opacity-50 text-white font-semibold rounded-lg transition-colors text-sm mt-2 flex items-center justify-center gap-2"
              >
                {loginMutation.isPending ? (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Authenticating…
                  </>
                ) : "Sign In to Platform"}
              </button>
            </form>
          </Form>

          {/* Divider */}
          <div className="border-t border-white/[0.06] pt-5 space-y-3">
            <p className="text-[10px] text-white/25 text-center leading-relaxed">
              This is a restricted government system. Unauthorised access is a criminal offence.
            </p>
            <div className="flex items-center justify-center gap-2">
              <img src="/coat-of-arms.png" alt="" className="h-4 w-4 object-contain opacity-25" />
              <p className="text-[10px] text-white/25">Government of Uganda · © 2026</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
