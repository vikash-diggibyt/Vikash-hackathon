import React, { useMemo, useState } from 'react'
import {
  Search,
  RefreshCw,
  ArrowUpRight,
  Inbox,
  Filter,
  Plus,
  LayoutGrid,
  List,
  AlertTriangle,
  Clock,
  CheckCircle2,
  X,
  Sparkles,
  Eye,
} from 'lucide-react'
import { StatusPill, PriorityBadge, FlagChip, RiskRingMini, RiskGauge } from '../components/Badges'
import { formatCurrency, formatTimestamp, ACTION_LABEL } from '../utils'

const STATUS_TABS = [
  { key: 'ALL', label: 'All Cases' },
  { key: 'PENDING_APPROVAL', label: 'Pending' },
  { key: 'NEEDS_INFO', label: 'Needs Info' },
  { key: 'COMPLETED', label: 'Completed' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'UNSUPPORTED', label: 'Unsupported' },
]

export function QueuePage({ cases, loading, roleMeta, onOpenCase, onRefresh, onGoSubmit }) {
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [priorityFilter, setPriorityFilter] = useState('ALL')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [viewMode, setViewMode] = useState('table') // 'table' | 'grid'
  const [previewRow, setPreviewRow] = useState(null)

  const counts = useMemo(() => {
    const map = { ALL: cases.length }
    for (const c of cases) {
      map[c.status] = (map[c.status] || 0) + 1
    }
    return map
  }, [cases])

  const avgRisk = useMemo(() => {
    if (!cases.length) return 0
    return Math.round(cases.reduce((acc, c) => acc + Number(c.risk_score || 0), 0) / cases.length)
  }, [cases])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    let rows = cases.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false
      if (priorityFilter !== 'ALL' && c.priority !== priorityFilter) return false
      if (!q) return true
      return [
        c.request_id,
        c.order_id,
        c.sku,
        c.requester_name,
        c.store_id,
        c.classification,
        (c.exception_flags || []).join(' '),
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    })

    if (sortBy === 'risk_desc') {
      rows = [...rows].sort((a, b) => (b.risk_score || 0) - (a.risk_score || 0))
    } else if (sortBy === 'priority') {
      const rank = { P1: 0, P2: 1, P3: 2 }
      rows = [...rows].sort((a, b) => (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9))
    } else if (sortBy === 'amount_desc') {
      rows = [...rows].sort((a, b) => (b.amount || 0) - (a.amount || 0))
    }
    return rows
  }, [cases, statusFilter, priorityFilter, search, sortBy])

  return (
    <div className="animate-fade-in space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Case Queue</h1>
          <p className="mt-1 text-sm text-slate-500">
            Scoped to <strong className="text-slate-700">{roleMeta?.label}</strong>
            {roleMeta?.store_id ? ` (Store ${roleMeta.store_id})` : ''}. Click a row to quick-preview or open the full approval desk.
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
              onClick={() => setViewMode('grid')}
              title="Card grid view"
              className={`rounded-lg p-1.5 transition-colors ${
                viewMode === 'grid' ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
          <button
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {roleMeta?.can_submit && (
            <button
              onClick={onGoSubmit}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:from-indigo-700 hover:to-violet-700 transition-all"
            >
              <Plus className="h-3.5 w-3.5" />
              New Return
            </button>
          )}
        </div>
      </div>

      {/* Queue Mini Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total Visible</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">{cases.length}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Inbox className="h-5 w-5" />
          </div>
        </div>
        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Pending Gate</div>
            <div className="mt-1 text-2xl font-extrabold text-amber-600 tabular-nums">{counts.PENDING_APPROVAL || 0}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Clock className="h-5 w-5" />
          </div>
        </div>
        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Completed</div>
            <div className="mt-1 text-2xl font-extrabold text-emerald-600 tabular-nums">{counts.COMPLETED || 0}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>
        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Avg Risk Score</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">{avgRisk}</div>
          </div>
          <RiskRingMini score={avgRisk} size={44} />
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => {
          const active = statusFilter === t.key
          const count = counts[t.key] || 0
          return (
            <button
              key={t.key}
              onClick={() => setStatusFilter(t.key)}
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all border ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
              }`}
            >
              {t.label}
              <span
                className={`inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Search & Controls */}
      <div className="card-surface overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center md:justify-between bg-slate-50/40">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search case ID, order, SKU, store, or flag…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Priorities</option>
              <option value="P1">P1 · Critical</option>
              <option value="P2">P2 · Elevated</option>
              <option value="P3">P3 · Standard</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="risk_desc">Highest Risk</option>
              <option value="priority">Priority (P1→P3)</option>
              <option value="amount_desc">Highest Amount</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Inbox className="h-7 w-7" />
            </div>
            <div className="mt-3 text-sm font-bold text-slate-700">No matching cases</div>
            <p className="mt-1 text-xs text-slate-400">
              {cases.length === 0
                ? 'Submit a new return request to populate this queue.'
                : 'Try clearing your search or status filter.'}
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 bg-slate-50/40">
            {filtered.map((row) => (
              <div
                key={row.request_id}
                onClick={() => onOpenCase(row.request_id)}
                className="group cursor-pointer rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm hover:border-indigo-400 hover:shadow-card transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                        {row.request_id}
                      </span>
                      <PriorityBadge priority={row.priority} />
                    </div>
                    <div className="mt-1 text-xs font-mono text-slate-500">
                      {row.order_id || 'No Order'} {row.sku ? `· ${row.sku}` : ''}
                    </div>
                  </div>
                  <RiskRingMini score={row.risk_score} size={46} />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                      Store {row.store_id || '—'}
                    </span>
                    <span className="font-bold text-slate-900 tabular-nums text-sm">
                      {formatCurrency(row.amount)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 min-h-[24px]">
                    {(row.exception_flags || []).length > 0 ? (
                      (row.exception_flags || []).slice(0, 3).map((f) => <FlagChip key={f} flag={f} />)
                    ) : (
                      <span className="text-[11px] font-medium text-emerald-600">Clean policy check</span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <StatusPill status={row.status} />
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 opacity-80 group-hover:opacity-100">
                    Open Case
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Case / Order</th>
                  <th className="px-4 py-3">Store</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Classification & Flags</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3 text-center">Risk</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((row) => {
                  const isPreviewed = previewRow?.request_id === row.request_id
                  return (
                    <tr
                      key={row.request_id}
                      onClick={() => setPreviewRow(row)}
                      className={`group cursor-pointer transition-colors ${
                        isPreviewed ? 'bg-indigo-50/70' : 'hover:bg-slate-50/90'
                      }`}
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                          {row.request_id}
                        </div>
                        <div className="text-xs text-slate-500 font-mono">
                          {row.order_id || 'No Order'} {row.sku ? `· ${row.sku}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          {row.store_id || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(row.amount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-xs font-semibold text-slate-700 mb-1">
                          {String(row.classification || '').replace(/_/g, ' ')}
                        </div>
                        <div className="flex flex-wrap gap-1 max-w-[260px]">
                          {(row.exception_flags || []).slice(0, 2).map((f) => (
                            <FlagChip key={f} flag={f} />
                          ))}
                          {(row.exception_flags || []).length > 2 && (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                              +{row.exception_flags.length - 2}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <PriorityBadge priority={row.priority} />
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <RiskRingMini score={row.risk_score} size={40} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusPill status={row.status} />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="text-xs text-slate-600 tabular-nums">
                          {formatTimestamp(row.created_at).slice(0, 16)}
                        </div>
                        <div className="text-[11px] text-slate-400">{row.requester_name}</div>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setPreviewRow(row)
                            }}
                            title="Quick preview"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              onOpenCase(row.request_id)
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-600 hover:text-white transition-colors"
                          >
                            Open
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Interactive Quick Preview Slide-Over Drawer */}
      {previewRow && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setPreviewRow(null)}
          />
          <div className="relative z-10 flex w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200 animate-fade-in overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 p-6">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg font-extrabold text-slate-900">
                    {previewRow.request_id}
                  </span>
                  <PriorityBadge priority={previewRow.priority} />
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <StatusPill status={previewRow.status} />
                  <span className="text-xs text-slate-400">Store {previewRow.store_id}</span>
                </div>
              </div>
              <button
                onClick={() => setPreviewRow(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 p-6 space-y-5">
              {/* Proper Centered Interactive Risk Gauge */}
              <div className="flex items-center gap-5 rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
                <RiskGauge score={previewRow.risk_score} size={116} factorCount={(previewRow.exception_flags || []).length} />
                <div className="min-w-0 space-y-1.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Classification</div>
                  <div className="text-sm font-bold text-slate-900">
                    {String(previewRow.classification || '').replace(/_/g, ' ')}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{previewRow.risk_rationale}</p>
                </div>
              </div>

              {/* Flags */}
              {(previewRow.exception_flags || []).length > 0 && (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Exception Flags
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {previewRow.exception_flags.map((f) => (
                      <FlagChip key={f} flag={f} />
                    ))}
                  </div>
                </div>
              )}

              {/* AI Advisory Summary */}
              <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 to-violet-50/50 p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Advisory Recommendation
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{previewRow.ai_summary}</p>
                <div className="text-[11px] font-semibold text-indigo-800 pt-1">
                  Next step: {ACTION_LABEL[previewRow.ai_suggested_action] || previewRow.ai_suggested_action}
                </div>
              </div>

              {/* Quick Facts */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-slate-400 font-medium">Order ID</div>
                  <div className="mt-0.5 font-mono font-bold text-slate-900">{previewRow.order_id || '—'}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-slate-400 font-medium">Amount</div>
                  <div className="mt-0.5 font-bold text-slate-900 tabular-nums">{formatCurrency(previewRow.amount)}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-slate-400 font-medium">Requester</div>
                  <div className="mt-0.5 font-semibold text-slate-800">{previewRow.requester_name}</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <div className="text-slate-400 font-medium">SKU</div>
                  <div className="mt-0.5 font-mono font-semibold text-slate-800">{previewRow.sku || '—'}</div>
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-slate-100 bg-slate-50/70">
              <button
                onClick={() => {
                  const id = previewRow.request_id
                  setPreviewRow(null)
                  onOpenCase(id)
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-md hover:from-indigo-700 hover:to-violet-700 transition-all"
              >
                Open Full Case & Approval Desk
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
