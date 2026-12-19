import React from 'react'
import {
  LayoutDashboard,
  FilePlus2,
  Inbox,
  Database,
  ScrollText,
  Sparkles,
  CheckCircle2,
  Layers,
  LogOut,
  Repeat,
  ShieldCheck,
  ExternalLink,
  BarChart2,
} from 'lucide-react'
import { initials } from '../utils'

export function Sidebar({
  activePage,
  onNavigate,
  meta,
  role,
  email,
  pendingCount,
  totalCount,
  onSwitchRole,
  onSignOut,
}) {
  const roles = meta?.roles || []
  const currentRole = roles.find((r) => r.key === role)

  // Only expose navigation items the active role has access to
  const allNav = [
    {
      id: 'dashboard',
      label: 'Operations BI',
      icon: LayoutDashboard,
      visible: !currentRole || currentRole.can_dashboard,
    },
    {
      id: 'submit',
      label: 'Submit Return',
      icon: FilePlus2,
      visible: !currentRole || currentRole.can_submit,
    },
    {
      id: 'queue',
      label: 'Case Queue',
      icon: Inbox,
      badge: pendingCount > 0 ? pendingCount : totalCount > 0 ? totalCount : null,
      badgeStyle: pendingCount > 0 ? 'bg-amber-500 text-white' : 'bg-slate-700 text-slate-200',
      visible: true,
    },
    {
      id: 'reference',
      label: 'ERP & Policies',
      icon: Database,
      visible: true,
    },
    {
      id: 'audit',
      label: 'Audit Trail',
      icon: ScrollText,
      visible: true,
    },
  ]

  const navItems = allNav.filter((item) => item.visible)

  return (
    <aside className="flex w-[264px] shrink-0 flex-col bg-[#0B1120] text-slate-200 min-h-screen border-r border-slate-800/80">
      {/* Brand Header */}
      <div className="px-5 pt-6 pb-5 border-b border-slate-800/70">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25 ring-1 ring-white/10">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-[15px] font-extrabold tracking-tight text-white">ReturnFlow</div>
            <div className="text-[11px] font-medium text-slate-400">Returns Exception Desk</div>
          </div>
        </div>
      </div>

      {/* Role-scoped Navigation */}
      <nav className="px-3 py-5 space-y-1 flex-1">
        <div className="px-3 mb-2.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Menu
        </div>
        {navItems.map((item) => {
          const Icon = item.icon
          const active =
            activePage === item.id || (activePage === 'case_detail' && item.id === 'queue')
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                active
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-md shadow-indigo-600/25'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`} />
                <span>{item.label}</span>
              </span>
              {item.badge ? (
                <span
                  className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    active ? 'bg-white/20 text-white' : item.badgeStyle
                  }`}
                >
                  {item.badge}
                </span>
              ) : null}
            </button>
          )
        })}

        {/* Direct Databricks AI/BI Dashboard Link (authorized BI roles only) */}
        {currentRole?.can_dashboard && meta?.bi_dashboard_url && (
          <div className="pt-4">
            <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              Workspace BI
            </div>
            <a
              href={meta.bi_dashboard_url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex w-full items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-2.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20 hover:text-white transition-all"
            >
              <span className="flex items-center gap-2.5">
                <BarChart2 className="h-4 w-4 text-indigo-300 shrink-0" />
                <span>Databricks AI/BI</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-indigo-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
            </a>
          </div>
        )}

        {/* Compact Access Scope Card */}
        {currentRole && (
          <div className="pt-6 px-1">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Access Level
                </span>
                <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                  {currentRole.can_view_all
                    ? 'All Stores'
                    : currentRole.store_id
                      ? `Store ${currentRole.store_id}`
                      : 'Own Cases'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {currentRole.can_submit && (
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                    Submit
                  </span>
                )}
                {currentRole.can_approve && (
                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                    Approve
                  </span>
                )}
                {currentRole.can_dashboard && (
                  <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-300">
                    BI Analytics
                  </span>
                )}
                <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                  Audit View
                </span>
              </div>
            </div>
          </div>
        )}
      </nav>

      {/* Live Engine Status */}
      <div className="px-4 py-3 border-t border-slate-800/70 space-y-1.5 text-[11px]">
        <div className="flex items-center gap-2 text-slate-300">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">
            {meta?.backend === 'databricks' ? 'Databricks UC Live' : 'SQLite Local Store'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
          <span className="truncate" title={meta?.model}>
            {meta?.model?.replace('system.ai.', '') || 'Deterministic AI'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>Synthetic data only</span>
        </div>
      </div>

      {/* Signed-in User Profile & Actions */}
      <div className="p-3.5 border-t border-slate-800/80 bg-slate-950/60 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white shadow-sm">
            {initials(currentRole?.actor_name || email)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-white truncate">
              {currentRole?.label || role}
            </div>
            <div className="text-[11px] text-slate-400 truncate" title={email}>
              {email}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={onSwitchRole}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800/90 px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-colors"
          >
            <Repeat className="h-3 w-3" />
            Switch Role
          </button>
          <button
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800/50 px-2 py-1.5 text-[11px] font-semibold text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 transition-colors"
          >
            <LogOut className="h-3 w-3" />
            Sign Out
          </button>
        </div>
      </div>
    </aside>
  )
}
