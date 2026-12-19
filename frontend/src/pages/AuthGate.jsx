import React, { useState } from 'react'
import {
  Layers,
  Mail,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Sparkles,
  Database,
  CheckCircle2,
  FileSearch,
  BarChart3,
  Store,
  Headphones,
  UserCheck,
  Building2,
  Lock,
  ShieldAlert,
  BadgeCheck,
  LogIn,
} from 'lucide-react'
import { initials } from '../utils'

const ROLE_VISUALS = {
  customer_service: {
    icon: Headphones,
    gradient: 'from-sky-500 to-indigo-600',
    softBg: 'bg-sky-50',
    softText: 'text-sky-700',
    summary: 'Open return cases from emails, invoices, or uploads and track your submitted queue.',
    capabilities: ['Submit & upload returns', 'Live extraction pre-check', 'Track own cases'],
  },
  store_associate: {
    icon: Store,
    gradient: 'from-emerald-500 to-teal-600',
    softBg: 'bg-emerald-50',
    softText: 'text-emerald-700',
    summary: 'Submit in-store returns for Store S01 with real-time ERP order and policy verification.',
    capabilities: ['Submit Store S01 returns', 'ERP & policy lookup', 'Track own cases'],
  },
  store_manager: {
    icon: UserCheck,
    gradient: 'from-amber-500 to-orange-600',
    softBg: 'bg-amber-50',
    softText: 'text-amber-700',
    summary: 'Review flagged exceptions for Store S01, approve or reject refunds, and monitor store KPIs.',
    capabilities: ['Approve / reject S01 cases', 'Store BI dashboard', 'Full S01 audit trail'],
  },
  ops_manager: {
    icon: BarChart3,
    gradient: 'from-violet-600 to-indigo-600',
    softBg: 'bg-violet-50',
    softText: 'text-violet-700',
    summary: 'Oversee cross-store operations, exception drivers, SLA turnaround, and compliance audits.',
    capabilities: ['All-store BI control tower', 'Full case visibility', 'Compliance audit export'],
  },
}

const FEATURES = [
  { icon: FileSearch, title: 'Smart Intake & Extraction', desc: 'Parse emails, invoices & uploads with real-time ERP validation' },
  { icon: Database, title: 'Deterministic Policy Checks', desc: 'Instant SKU, window, amount, receipt & 30-day return verification' },
  { icon: Sparkles, title: 'Advisory AI + Guardrails', desc: 'Databricks LLM recommends next steps — humans decide refunds' },
  { icon: ShieldCheck, title: 'Role-Aware Audit Trail', desc: 'Every view, AI output, and approval logged for full traceability' },
]

export function AuthGate({ meta, authUser, signedOut, onReenterSso, onComplete }) {
  const ssoRequired = Boolean(authUser?.sso_required)
  const ssoAuthenticated = Boolean(authUser?.authenticated && authUser?.email)

  // In Databricks SSO mode, NEVER allow free-text email entry.
  const [step, setStep] = useState(ssoRequired || ssoAuthenticated ? 'role' : 'login')
  const [email, setEmail] = useState(
    ssoAuthenticated ? authUser.email : 'vikash.kumar@diggibyte.com'
  )
  const [emailError, setEmailError] = useState('')
  const [selectedRole, setSelectedRole] = useState(meta?.roles?.[0]?.key || 'ops_manager')

  const roles = meta?.roles || []
  const verifiedEmail = ssoAuthenticated ? authUser.email : email.trim()

  function handleLocalLoginSubmit(e) {
    e.preventDefault()
    if (ssoRequired) return
    const clean = email.trim()
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setEmailError('Please enter a valid work email address.')
      return
    }
    setEmailError('')
    setStep('role')
  }

  function handleEnter() {
    if (!selectedRole) return
    if (ssoRequired && !ssoAuthenticated) return
    onComplete({ email: verifiedEmail, role: selectedRole })
  }

  // Case 1: Production Databricks SSO required, but request has no verified SSO identity header
  const ssoBlocked = ssoRequired && !ssoAuthenticated

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F4F5F9]">
      {/* Left Brand Hero */}
      <div className="relative lg:w-[46%] xl:w-[44%] auth-mesh text-white p-8 lg:p-12 xl:p-14 flex flex-col justify-between overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -left-16 h-72 w-72 rounded-full bg-indigo-500/25 blur-3xl animate-float-slow" />
        <div className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl animate-float-slower" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/35 ring-1 ring-white/15">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-lg font-extrabold tracking-tight text-white">ReturnFlow</div>
            <div className="text-xs font-medium text-indigo-200/80">Retail Returns Exception Desk</div>
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0 space-y-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-indigo-100 ring-1 ring-white/15 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              {ssoRequired ? 'Protected by Databricks SSO' : 'Enterprise Retail Operations · Local Dev'}
            </div>
            <h1 className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-[1.15] text-white">
              Intelligent returns triage,{' '}
              <span className="bg-gradient-to-r from-indigo-300 via-sky-200 to-violet-300 bg-clip-text text-transparent">
                always human-approved.
              </span>
            </h1>
            <p className="text-sm leading-relaxed text-slate-300 max-w-md">
              Turn unstructured emails, invoices, and exception claims into a single role-aware workflow with explainable risk scoring, ERP verification, and immutable compliance logs.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {FEATURES.map((f) => {
              const Icon = f.icon
              return (
                <div
                  key={f.title}
                  className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 backdrop-blur-sm hover:bg-white/[0.09] transition-colors"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/25 text-indigo-200 mb-3">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="text-xs font-bold text-white">{f.title}</div>
                  <div className="mt-1 text-[11px] leading-relaxed text-slate-400">{f.desc}</div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-6 border-t border-white/10">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Store: {meta?.backend === 'databricks' ? 'Databricks Unity Catalog' : 'Local SQLite Engine'}
          </span>
          <span className="text-slate-600">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3 w-3 text-slate-400" />
            {ssoRequired ? 'Workspace SSO enforced' : 'Local dev mode'}
          </span>
        </div>
      </div>

      {/* Right Interactive Auth Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-2xl">
          {ssoBlocked ? (
            /* Strictly block unauthenticated access in Databricks Apps mode */
            <div className="card-surface p-8 sm:p-10 animate-scale-in max-w-md mx-auto lg:mx-0 text-center space-y-5">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
                <ShieldAlert className="h-7 w-7" />
              </div>
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Databricks SSO Required</h2>
                <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                  Only authorized users signed in through Databricks workspace SSO with access to this app can continue.
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:from-indigo-700 hover:to-violet-700 transition-all"
              >
                <LogIn className="h-4 w-4" />
                Retry Databricks SSO Sign-In
              </button>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-[11px] text-slate-500">
                Manual email entry is disabled in production to prevent unauthorized access.
              </div>
            </div>
          ) : signedOut && ssoAuthenticated ? (
            /* Clean signed-out confirmation in SSO mode — NEVER shows a spoofable email box */
            <div className="card-surface p-8 sm:p-10 animate-scale-in max-w-md mx-auto lg:mx-0 space-y-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                <BadgeCheck className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Session locked</h2>
                <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">
                  Your ReturnFlow workspace session was cleared. Your verified Databricks SSO identity is:
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-emerald-900 truncate">{authUser.email}</div>
                  <div className="text-[11px] text-emerald-700">Verified by Databricks Workspace SSO</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onReenterSso}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:from-indigo-700 hover:to-violet-700 transition-all"
              >
                Continue as {authUser.email.split('@')[0]}
                <ArrowRight className="h-4 w-4" />
              </button>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                To switch to a different user account, sign out of your Databricks workspace in the top-right menu and reopen this app.
              </p>
            </div>
          ) : step === 'login' && !ssoRequired && !ssoAuthenticated ? (
            /* Local Dev Mode (SQLite only) */
            <div className="card-surface p-8 sm:p-10 animate-scale-in max-w-md mx-auto lg:mx-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-600/20 mb-4">
                Local Dev Mode (SQLite)
              </div>
              <div className="mb-6">
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Sign in to ReturnFlow</h2>
                <p className="mt-1.5 text-sm text-slate-500">
                  Enter a local developer email to test roles. On Databricks Apps, free-text login is disabled and SSO is strictly enforced.
                </p>
              </div>

              <form onSubmit={handleLocalLoginSubmit} className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-2">Developer Email</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value)
                        if (emailError) setEmailError('')
                      }}
                      placeholder="you@company.com"
                      autoFocus
                      className={`w-full rounded-xl border bg-slate-50/60 py-3 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-4 transition-all ${
                        emailError
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                          : 'border-slate-200 focus:border-indigo-500 focus:ring-indigo-500/15'
                      }`}
                    />
                  </div>
                  {emailError && <p className="mt-1.5 text-xs font-medium text-rose-600">{emailError}</p>}
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:from-indigo-700 hover:to-violet-700 transition-all"
                >
                  Continue to Role Selection
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          ) : (
            /* Step 2: Verified Role Selection */
            <div className="space-y-6 animate-fade-in">
              <div>
                {!ssoAuthenticated && !ssoRequired && (
                  <button
                    onClick={() => setStep('login')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600 mb-2 transition-colors"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Change email
                  </button>
                )}

                {ssoAuthenticated && (
                  <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800 mb-3">
                    <BadgeCheck className="h-4 w-4 text-emerald-600" />
                    Verified via Databricks SSO: <span className="font-mono">{authUser.email}</span>
                  </div>
                )}

                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">Choose your workspace role</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Signed in as <strong className="text-slate-800">{verifiedEmail}</strong>. Select one role to enter with its exact permissions.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {roles.map((r) => {
                  const visual = ROLE_VISUALS[r.key] || ROLE_VISUALS.customer_service
                  const Icon = visual.icon
                  const isSelected = selectedRole === r.key
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => setSelectedRole(r.key)}
                      className={`group relative text-left rounded-2xl p-5 border-2 transition-all duration-200 ${
                        isSelected
                          ? 'bg-white border-indigo-600 shadow-lg shadow-indigo-500/10 ring-4 ring-indigo-500/10'
                          : 'bg-white/90 border-slate-200/80 hover:border-indigo-300 hover:bg-white hover:shadow-card'
                      }`}
                    >
                      <div
                        className={`absolute top-4 right-4 flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all ${
                          isSelected
                            ? 'bg-indigo-600 border-indigo-600 text-white scale-105'
                            : 'border-slate-300 bg-white group-hover:border-indigo-400'
                        }`}
                      >
                        {isSelected && <CheckCircle2 className="h-4 w-4" />}
                      </div>

                      <div className="flex items-center gap-3 pr-8">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${visual.gradient} text-white shadow-md`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 truncate">{r.label}</div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-slate-100 text-[9px] font-bold text-slate-600">
                              {initials(r.actor_name)}
                            </span>
                            <span className="text-xs text-slate-500 truncate">{r.actor_name}</span>
                          </div>
                        </div>
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-slate-500">{visual.summary}</p>

                      <div className="mt-3.5 pt-3 border-t border-slate-100 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-slate-400 uppercase tracking-wider">Scope</span>
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${visual.softBg} ${visual.softText}`}>
                            <Building2 className="h-3 w-3" />
                            {r.can_view_all ? 'All Stores' : r.store_id ? `Store ${r.store_id}` : 'Own Cases'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {visual.capabilities.map((cap) => (
                            <span
                              key={cap}
                              className="rounded-md bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200/80"
                            >
                              {cap}
                            </span>
                          ))}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
                <div className="text-xs text-slate-500">
                  {ssoAuthenticated
                    ? 'Authenticated by Databricks Apps SSO. Switch roles anytime from the sidebar.'
                    : 'Local dev mode. Switch roles or sign out anytime from the sidebar.'}
                </div>
                <button
                  type="button"
                  onClick={handleEnter}
                  disabled={!selectedRole}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:from-indigo-700 hover:to-violet-700 transition-all disabled:opacity-50"
                >
                  Enter Workspace
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
