import React, { useMemo, useState } from 'react'
import {
  Search,
  RefreshCw,
  ScrollText,
  ArrowUpRight,
  Download,
  List,
  Clock,
  Send,
  FileText,
  Gauge,
  Sparkles,
  CheckCircle2,
  XCircle,
  Ban,
} from 'lucide-react'
import { formatTimestamp } from '../utils'

const ACTION_BADGE = {
  SUBMIT: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  EXTRACT: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  CLASSIFY: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  AI_SUGGEST: 'bg-violet-50 text-violet-700 ring-violet-600/20',
  APPROVED: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  REJECTED: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  DENY: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  STATUS: 'bg-slate-100 text-slate-600 ring-slate-500/20',
}

const ACTION_ICON = {
  SUBMIT: { icon: Send, bg: 'bg-indigo-100', text: 'text-indigo-600' },
  EXTRACT: { icon: FileText, bg: 'bg-sky-100', text: 'text-sky-600' },
  CLASSIFY: { icon: Gauge, bg: 'bg-amber-100', text: 'text-amber-600' },
  AI_SUGGEST: { icon: Sparkles, bg: 'bg-violet-100', text: 'text-violet-600' },
  APPROVED: { icon: CheckCircle2, bg: 'bg-emerald-100', text: 'text-emerald-600' },
  REJECTED: { icon: XCircle, bg: 'bg-rose-100', text: 'text-rose-600' },
  DENY: { icon: Ban, bg: 'bg-rose-100', text: 'text-rose-600' },
  STATUS: { icon: Clock, bg: 'bg-slate-100', text: 'text-slate-600' },
}

function exportEventsCsv(rows) {
  const headers = ['event_id', 'created_at', 'request_id', 'action', 'actor_name', 'actor_role', 'detail']
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'returnflow_audit_log.csv'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(a.href)
}

export function AuditPage({ events, loading, roleMeta, onRefresh, onOpenCase }) {
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('ALL')
  const [viewMode, setViewMode] = useState('table')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (events || []).filter((ev) => {
      if (actionFilter !== 'ALL' && ev.action !== actionFilter) return false
      if (!q) return true
      return [ev.request_id, ev.actor_name, ev.actor_role, ev.action, ev.detail]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [events, search, actionFilter])

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Compliance Audit Trail</h1>
          <p className="mt-1 text-sm text-slate-500">
            Role-scoped record of every submission, extraction, risk score, AI suggestion, and human decision visible to{' '}
            <strong className="text-slate-700">{roleMeta?.label}</strong>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm">
            <button
              onClick={() => setViewMode('table')}
              title="Table view"
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === 'table' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode('timeline')}
              title="Timeline view"
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === 'timeline' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Clock className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={() => exportEventsCsv(filtered)}
            disabled={!filtered.length}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            Export CSV
          </button>
          <button
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="card-surface overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center md:justify-between bg-slate-50/40">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search case ID, actor, action, or detail…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-400">{filtered.length} events</span>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Actions</option>
              {['SUBMIT', 'EXTRACT', 'CLASSIFY', 'AI_SUGGEST', 'STATUS', 'APPROVED', 'REJECTED', 'DENY'].map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <ScrollText className="h-6 w-6" />
            </div>
            <div className="mt-3 text-sm font-semibold text-slate-700">No audit events</div>
          </div>
        ) : viewMode === 'timeline' ? (
          <div className="p-6">
            <ol className="relative space-y-4 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
              {filtered.map((ev) => {
                const meta = ACTION_ICON[ev.action] || ACTION_ICON.STATUS
                const Icon = meta.icon
                return (
                  <li key={ev.event_id} className="relative flex gap-3.5">
                    <div
                      className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${meta.bg} ${meta.text}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1 rounded-xl border border-slate-200/80 bg-slate-50/50 px-4 py-3 hover:bg-white transition-colors">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{ev.action}</span>
                          {ev.request_id && ev.request_id !== 'NONE' && (
                            <button
                              onClick={() => onOpenCase(ev.request_id)}
                              className="inline-flex items-center gap-0.5 rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                            >
                              {ev.request_id}
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          )}
                          <span className="text-[11px] text-slate-500">
                            {ev.actor_name} · {ev.actor_role}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400">
                          {formatTimestamp(ev.created_at)}
                        </span>
                      </div>
                      {ev.detail && <p className="mt-1 text-xs text-slate-600">{ev.detail}</p>}
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Timestamp</th>
                  <th className="px-4 py-3">Case ID</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Evidence Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((ev) => (
                  <tr key={ev.event_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3 font-mono text-slate-500 whitespace-nowrap">
                      {formatTimestamp(ev.created_at)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {ev.request_id && ev.request_id !== 'NONE' ? (
                        <button
                          onClick={() => onOpenCase(ev.request_id)}
                          className="inline-flex items-center gap-1 font-mono font-semibold text-indigo-600 hover:underline whitespace-nowrap"
                        >
                          {ev.request_id}
                          <ArrowUpRight className="h-3 w-3 shrink-0" />
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${
                          ACTION_BADGE[ev.action] || ACTION_BADGE.STATUS
                        }`}
                      >
                        {ev.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-semibold text-slate-800">{ev.actor_name}</span>
                      <span className="text-slate-400 ml-1">({ev.actor_role})</span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 max-w-md">{ev.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
