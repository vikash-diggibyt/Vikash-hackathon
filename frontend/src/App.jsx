import React, { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, AlertTriangle, XCircle, X, Menu, Loader2 } from 'lucide-react'
import { api } from './api'
import { AuthGate } from './pages/AuthGate'
import { Sidebar } from './components/Sidebar'
import { SubmitPage } from './pages/SubmitPage'
import { QueuePage } from './pages/QueuePage'
import { CaseDetailPage } from './pages/CaseDetailPage'
import { DashboardPage } from './pages/DashboardPage'
import { ReferencePage } from './pages/ReferencePage'
import { AuditPage } from './pages/AuditPage'

const SESSION_KEY = 'returnflow_session_v1'
const PAGE_KEY = 'returnflow_active_page_v1'

function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function loadSavedPage() {
  try {
    const saved = sessionStorage.getItem(PAGE_KEY)
    if (saved && ['dashboard', 'submit', 'queue', 'reference', 'audit'].includes(saved)) {
      return saved
    }
  } catch {
    // ignore storage errors
  }
  return null
}

function defaultPageForRole(rm) {
  if (rm?.can_dashboard) return 'dashboard'
  if (rm?.can_submit) return 'submit'
  return 'queue'
}

export default function App() {
  const [authUser, setAuthUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [signedOut, setSignedOut] = useState(false)

  const [meta, setMeta] = useState(null)
  const [session, setSession] = useState(loadSession) // { email, role } | null
  const [activePage, setActivePage] = useState(() => loadSavedPage() || 'queue')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const [cases, setCases] = useState([])
  const [casesLoading, setCasesLoading] = useState(false)
  const [selectedCase, setSelectedCase] = useState(null)

  const [dashboardData, setDashboardData] = useState(null)
  const [dashboardLoading, setDashboardLoading] = useState(false)

  const [orders, setOrders] = useState([])
  const [policies, setPolicies] = useState([])

  const [auditEvents, setAuditEvents] = useState([])
  const [auditLoading, setAuditLoading] = useState(false)

  const [prefillText, setPrefillText] = useState('')
  const [toast, setToast] = useState(null)

  const notify = useCallback((type, message) => {
    setToast({ type, message, id: Date.now() })
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev))
    }, 4500)
  }, [])

  // Step 1: Verify Databricks SSO identity BEFORE loading app data
  useEffect(() => {
    let active = true
    async function bootstrap() {
      try {
        const me = await api.getAuthMe()
        if (!active) return
        setAuthUser(me)

        // If SSO is required and user isn't verified, clear any stale client session & stop.
        if (me.sso_required && !me.authenticated) {
          setSession(null)
          try {
            sessionStorage.removeItem(SESSION_KEY)
            sessionStorage.removeItem(PAGE_KEY)
          } catch {
            // ignore
          }
          setAuthLoading(false)
          return
        }

        // If SSO is authenticated, always bind session email to the verified SSO email.
        if (me.authenticated && me.email) {
          setSession((prev) => {
            if (!prev) return null
            if (prev.email === me.email) return prev
            const updated = { ...prev, email: me.email }
            try {
              sessionStorage.setItem(SESSION_KEY, JSON.stringify(updated))
            } catch {
              // ignore
            }
            return updated
          })
        }

        const [m, o, p] = await Promise.all([
          api.getMeta(),
          api.listOrders(),
          api.listPolicies(),
        ])
        if (!active) return
        setMeta(m)
        setOrders(o.orders || [])
        setPolicies(p.policies || [])
      } catch (err) {
        if (!active) return
        notify('error', `Authentication or metadata check failed: ${err.message}`)
      } finally {
        if (active) setAuthLoading(false)
      }
    }
    bootstrap()
    return () => {
      active = false
    }
  }, [notify])

  const role = session?.role || null
  const roleMeta = meta?.roles?.find((r) => r.key === role)

  const loadCases = useCallback(
    async (targetRole) => {
      setCasesLoading(true)
      try {
        const res = await api.listCases(targetRole)
        setCases(res.cases || [])
      } catch (err) {
        notify('error', err.message)
      } finally {
        setCasesLoading(false)
      }
    },
    [notify]
  )

  const loadDashboard = useCallback(async (targetRole) => {
    setDashboardLoading(true)
    try {
      const data = await api.getDashboard(targetRole)
      setDashboardData(data)
    } catch {
      setDashboardData(null)
    } finally {
      setDashboardLoading(false)
    }
  }, [])

  const loadAudit = useCallback(async (targetRole) => {
    setAuditLoading(true)
    try {
      const res = await api.listAudit(targetRole)
      setAuditEvents(res.events || [])
    } catch {
      setAuditEvents([])
    } finally {
      setAuditLoading(false)
    }
  }, [])

  // Persist active page across reloads (skip transient case_detail)
  useEffect(() => {
    if (!session?.role || activePage === 'case_detail') return
    try {
      sessionStorage.setItem(PAGE_KEY, activePage)
    } catch {
      // ignore storage errors
    }
  }, [activePage, session?.role])

  // Load role-scoped data & ensure activePage is permitted for this role
  useEffect(() => {
    if (!meta || !session?.role) return
    const targetRole = session.role
    loadCases(targetRole)
    loadAudit(targetRole)
    const rm = meta.roles?.find((r) => r.key === targetRole)
    if (rm?.can_dashboard) {
      loadDashboard(targetRole)
    } else {
      setDashboardData(null)
    }
    setActivePage((prev) => {
      if (prev === 'dashboard' && !rm?.can_dashboard) return defaultPageForRole(rm)
      if (prev === 'submit' && !rm?.can_submit) return defaultPageForRole(rm)
      return prev
    })
  }, [session?.role, meta, loadCases, loadDashboard, loadAudit])

  function handleAuthComplete({ email, role: chosenRole }) {
    const trustedEmail = authUser?.authenticated && authUser?.email ? authUser.email : email
    const next = { email: trustedEmail, role: chosenRole }
    setSession(next)
    setSignedOut(false)
    setSelectedCase(null)
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(next))
    } catch {
      // ignore storage errors
    }
    const rm = meta?.roles?.find((r) => r.key === chosenRole)
    const landing = defaultPageForRole(rm)
    setActivePage(landing)
    try {
      sessionStorage.setItem(PAGE_KEY, landing)
    } catch {
      // ignore storage errors
    }
    notify('success', `Welcome, ${rm?.label || chosenRole}`)
  }

  function handleSwitchRole() {
    setSession(null)
    setSignedOut(false)
    setSelectedCase(null)
    setMobileNavOpen(false)
    try {
      sessionStorage.removeItem(SESSION_KEY)
      sessionStorage.removeItem(PAGE_KEY)
    } catch {
      // ignore
    }
  }

  function handleSignOut() {
    setSession(null)
    setSignedOut(true)
    setSelectedCase(null)
    setMobileNavOpen(false)
    try {
      sessionStorage.removeItem(SESSION_KEY)
      sessionStorage.removeItem(PAGE_KEY)
    } catch {
      // ignore
    }
  }

  async function openCase(requestId) {
    if (!role) return
    try {
      const c = await api.getCase(role, requestId)
      setSelectedCase(c)
      setActivePage('case_detail')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      notify('error', err.message)
    }
  }

  function handleCaseCreated(created, navigateToDetail) {
    loadCases(role)
    loadAudit(role)
    if (roleMeta?.can_dashboard) loadDashboard(role)
    if (navigateToDetail && created?.request_id) {
      openCase(created.request_id)
    }
  }

  function handleCaseUpdated(updated) {
    setSelectedCase(updated)
    loadCases(role)
    loadAudit(role)
    if (roleMeta?.can_dashboard) loadDashboard(role)
  }

  function handleStartReturnFromOrder(order) {
    const text = `Please process a return for order ${order.order_id}. SKU ${order.sku}, amount ${Number(
      order.amount
    ).toFixed(2)}, purchased on ${order.purchase_date}. Reason: size too small. ${
      order.receipt_present ? 'Receipt attached.' : 'No receipt available.'
    }`
    setPrefillText(text)
    setActivePage('submit')
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F4F5F9] gap-3 text-slate-600">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        <p className="text-sm font-medium">Verifying Databricks SSO identity…</p>
      </div>
    )
  }

  // Upfront SSO / Role Selection Gate
  if (!session || (authUser?.sso_required && !authUser?.authenticated)) {
    return (
      <>
        <AuthGate
          meta={meta}
          authUser={authUser}
          signedOut={signedOut}
          onReenterSso={() => setSignedOut(false)}
          onComplete={handleAuthComplete}
        />
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 animate-fade-in">
            <div className="flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-elevated">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
              <span>{toast.message}</span>
            </div>
          </div>
        )}
      </>
    )
  }

  const effectivePage =
    activePage === 'dashboard' && roleMeta && !roleMeta.can_dashboard
      ? defaultPageForRole(roleMeta)
      : activePage === 'submit' && roleMeta && !roleMeta.can_submit
        ? defaultPageForRole(roleMeta)
        : activePage

  const pendingCount = cases.filter((c) => c.status === 'PENDING_APPROVAL').length

  return (
    <div className="flex min-h-screen bg-[#F4F5F9]">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block sticky top-0 h-screen overflow-y-auto">
        <Sidebar
          activePage={effectivePage}
          onNavigate={(p) => {
            setActivePage(p)
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          meta={meta}
          role={role}
          email={session.email}
          pendingCount={pendingCount}
          totalCount={cases.length}
          onSwitchRole={handleSwitchRole}
          onSignOut={handleSignOut}
        />
      </div>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setMobileNavOpen(false)} />
          <div className="relative z-10 h-full overflow-y-auto">
            <Sidebar
              activePage={effectivePage}
              onNavigate={(p) => {
                setActivePage(p)
                setMobileNavOpen(false)
              }}
              meta={meta}
              role={role}
              email={session.email}
              pendingCount={pendingCount}
              totalCount={cases.length}
              onSwitchRole={handleSwitchRole}
              onSignOut={handleSignOut}
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Context Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/85 backdrop-blur-md px-5 lg:px-8 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-bold text-slate-900">ReturnFlow</span>
              <span className="text-slate-300">/</span>
              <span className="capitalize font-medium text-slate-600">
                {effectivePage === 'case_detail'
                  ? selectedCase?.request_id || 'Case Detail'
                  : effectivePage === 'reference'
                    ? 'ERP & Policies'
                    : effectivePage === 'dashboard'
                      ? 'Operations BI'
                      : effectivePage.replace('_', ' ')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {meta?.as_of_date && (
              <span className="hidden md:inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 tabular-nums">
                Policy date: {meta.as_of_date}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-600/15">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
              {roleMeta?.label || role}
              {roleMeta?.store_id ? ` · ${roleMeta.store_id}` : ''}
            </span>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-5 py-6 lg:px-8 lg:py-7 max-w-[1440px] w-full mx-auto">
          {effectivePage === 'dashboard' && (
            <DashboardPage
              data={dashboardData}
              loading={dashboardLoading}
              roleMeta={roleMeta}
              biDashboardUrl={meta?.bi_dashboard_url}
              biDashboardEditUrl={meta?.bi_dashboard_edit_url}
              onRefresh={() => loadDashboard(role)}
              onOpenCase={openCase}
            />
          )}

          {effectivePage === 'submit' && (
            <SubmitPage
              role={role}
              roleMeta={roleMeta}
              meta={meta}
              orders={orders}
              initialText={prefillText}
              onClearInitialText={() => setPrefillText('')}
              onCaseCreated={handleCaseCreated}
              notify={notify}
            />
          )}

          {effectivePage === 'queue' && (
            <QueuePage
              cases={cases}
              loading={casesLoading}
              roleMeta={roleMeta}
              onOpenCase={openCase}
              onRefresh={() => loadCases(role)}
              onGoSubmit={() => setActivePage('submit')}
            />
          )}

          {effectivePage === 'case_detail' && (
            <CaseDetailPage
              caseData={selectedCase}
              role={role}
              roleMeta={roleMeta}
              onBack={() => {
                setActivePage('queue')
                loadCases(role)
              }}
              onUpdated={handleCaseUpdated}
              notify={notify}
            />
          )}

          {effectivePage === 'reference' && (
            <ReferencePage
              orders={orders}
              policies={policies}
              roleMeta={roleMeta}
              asOfDate={meta?.as_of_date}
              onStartReturn={handleStartReturnFromOrder}
            />
          )}

          {effectivePage === 'audit' && (
            <AuditPage
              events={auditEvents}
              loading={auditLoading}
              roleMeta={roleMeta}
              onRefresh={() => loadAudit(role)}
              onOpenCase={openCase}
            />
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-fade-in">
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-elevated ${
              toast.type === 'success'
                ? 'bg-slate-900 border-slate-700 text-white'
                : toast.type === 'warning'
                  ? 'bg-amber-600 border-amber-500 text-white'
                  : 'bg-rose-600 border-rose-500 text-white'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : toast.type === 'warning' ? (
              <AlertTriangle className="h-4 w-4 text-amber-100 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 text-rose-100 shrink-0" />
            )}
            <span>{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-2 opacity-70 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
