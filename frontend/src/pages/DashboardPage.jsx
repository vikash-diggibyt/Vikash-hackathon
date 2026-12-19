import React, { useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence, useSpring, useTransform } from 'framer-motion'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import {
  BarChart3,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Gauge,
  RefreshCw,
  ArrowUpRight,
  Zap,
  Inbox,
  Sparkles,
  RotateCcw,
  Lightbulb,
  SlidersHorizontal,
  ArrowRight,
  ShieldCheck,
  XCircle,
  Ban,
  ExternalLink,
} from 'lucide-react'
import { StatusPill, PriorityBadge, RiskRingMini } from '../components/Badges'
import { STATUS_META, formatCurrency, formatFlag } from '../utils'

const PIE_COLORS = ['#4F46E5', '#F59E0B', '#64748B', '#0EA5E9', '#10B981']

const cardVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: (i) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.05, duration: 0.36, ease: [0.16, 1, 0.3, 1] },
  }),
}

function AnimatedNumber({ value, decimals = 0, suffix = '' }) {
  const numeric = Number(value || 0)
  const spring = useSpring(numeric, { stiffness: 120, damping: 22, mass: 0.7 })
  const display = useTransform(spring, (latest) =>
    decimals > 0 ? `${latest.toFixed(decimals)}${suffix}` : `${Math.round(latest)}${suffix}`
  )

  useEffect(() => {
    spring.set(numeric)
  }, [numeric, spring])

  return <motion.span>{display}</motion.span>
}

function KpiCard({ index, title, valueNode, subtitle, icon: Icon, accent = 'indigo', active, onClick }) {
  const palette = {
    indigo: 'from-indigo-500 to-violet-600 shadow-indigo-500/25',
    amber: 'from-amber-400 to-orange-500 shadow-amber-500/25',
    rose: 'from-rose-500 to-pink-600 shadow-rose-500/25',
    emerald: 'from-emerald-500 to-teal-600 shadow-emerald-500/25',
    sky: 'from-sky-500 to-blue-600 shadow-sky-500/25',
  }
  return (
    <motion.div
      custom={index}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      whileHover={{ y: -4, transition: { duration: 0.18 } }}
      whileTap={onClick ? { scale: 0.985 } : undefined}
      onClick={onClick}
      className={`card-surface p-5 flex flex-col justify-between gap-3 transition-all ${
        onClick ? 'cursor-pointer' : ''
      } ${
        active
          ? 'ring-2 ring-indigo-500 border-indigo-400 shadow-lg shadow-indigo-500/10'
          : 'hover:border-indigo-200 hover:shadow-card'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500">{title}</span>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-md ${palette[accent]}`}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div>
        <div className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">{valueNode}</div>
        {subtitle && <div className="mt-1 text-[11px] font-medium text-slate-400">{subtitle}</div>}
      </div>
    </motion.div>
  )
}

export function DashboardPage({ data, loading, roleMeta, biDashboardUrl, biDashboardEditUrl, onRefresh, onOpenCase }) {
  const [storeFilter, setStoreFilter] = useState('ALL')
  const [priorityFilter, setPriorityFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [classFilter, setClassFilter] = useState('ALL')
  const [flagFilter, setFlagFilter] = useState('ALL')
  const [activePieIdx, setActivePieIdx] = useState(null)

  const allRows = useMemo(() => data?.rows || [], [data])

  const availableStores = useMemo(() => {
    const counts = {}
    for (const r of allRows) {
      if (r.store_id) counts[r.store_id] = (counts[r.store_id] || 0) + 1
    }
    return Object.entries(counts)
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
  }, [allRows])

  const filteredRows = useMemo(() => {
    return allRows.filter((r) => {
      if (storeFilter !== 'ALL' && r.store_id !== storeFilter) return false
      if (priorityFilter !== 'ALL' && r.priority !== priorityFilter) return false
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false
      if (classFilter !== 'ALL' && r.classification !== classFilter) return false
      if (flagFilter !== 'ALL' && !(r.exception_flags || []).includes(flagFilter)) return false
      return true
    })
  }, [allRows, storeFilter, priorityFilter, statusFilter, classFilter, flagFilter])

  // Compute live cross-filtered BI aggregates
  const stats = useMemo(() => {
    const total = filteredRows.length
    const byStatus = {}
    const byClass = {}
    const byPriority = { P1: 0, P2: 0, P3: 0 }
    const byStore = {}
    const byFlag = {}
    const riskScores = []
    const tatHours = []
    let exceptionCount = 0

    for (const row of filteredRows) {
      const s = row.status || 'UNKNOWN'
      byStatus[s] = (byStatus[s] || 0) + 1
      const c = row.classification || 'UNKNOWN'
      byClass[c] = (byClass[c] || 0) + 1
      const p = row.priority || 'P3'
      byPriority[p] = (byPriority[p] || 0) + 1
      const st = row.store_id || 'UNASSIGNED'
      byStore[st] = (byStore[st] || 0) + 1
      if (row.risk_score !== null && row.risk_score !== undefined) {
        riskScores.push(Number(row.risk_score))
      }
      const flags = row.exception_flags || []
      if (flags.length > 0) {
        exceptionCount += 1
        for (const f of flags) {
          byFlag[f] = (byFlag[f] || 0) + 1
        }
      }
      const created = String(row.created_at || '')
      const decided = String(row.decided_at || row.updated_at || '')
      if ((s === 'COMPLETED' || s === 'REJECTED') && created && decided) {
        const start = new Date(created.replace(' ', 'T').slice(0, 19)).getTime()
        const end = new Date(decided.replace(' ', 'T').slice(0, 19)).getTime()
        if (!Number.isNaN(start) && !Number.isNaN(end)) {
          tatHours.push(Math.max((end - start) / 3600000, 0))
        }
      }
    }

    const activeQueue = Object.entries(byStatus).filter(
      ([k, v]) => (k === 'PENDING_APPROVAL' || k === 'NEEDS_INFO') && v > 0
    )
    activeQueue.sort((a, b) => b[1] - a[1])
    const bottleneck = activeQueue.length > 0 ? activeQueue[0][0] : 'CLEAR'

    const topFlagEntry = Object.entries(byFlag).sort((a, b) => b[1] - a[1])[0] || null

    return {
      total,
      pending: byStatus.PENDING_APPROVAL || 0,
      completed: byStatus.COMPLETED || 0,
      rejected: byStatus.REJECTED || 0,
      needsInfo: byStatus.NEEDS_INFO || 0,
      unsupported: byStatus.UNSUPPORTED || 0,
      exceptionCount,
      exceptionRate: total ? Math.round((exceptionCount / total) * 1000) / 10 : 0,
      avgTat: tatHours.length
        ? Math.round((tatHours.reduce((a, b) => a + b, 0) / tatHours.length) * 100) / 100
        : 0,
      avgRisk: riskScores.length
        ? Math.round((riskScores.reduce((a, b) => a + b, 0) / riskScores.length) * 10) / 10
        : 0,
      hoursSaved: Math.round(((total * 8) / 60) * 10) / 10,
      bottleneck,
      topFlag: topFlagEntry ? { key: topFlagEntry[0], count: topFlagEntry[1] } : null,
      byStatus,
      byClass,
      byPriority,
      byStore,
      byFlag,
    }
  }, [filteredRows])

  const hasFilters =
    storeFilter !== 'ALL' ||
    priorityFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    classFilter !== 'ALL' ||
    flagFilter !== 'ALL'

  function resetFilters() {
    setStoreFilter('ALL')
    setPriorityFilter('ALL')
    setStatusFilter('ALL')
    setClassFilter('ALL')
    setFlagFilter('ALL')
  }

  if (roleMeta && !roleMeta.can_dashboard) {
    return (
      <div className="animate-fade-in max-w-2xl mx-auto py-16">
        <div className="card-surface p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <Lock className="h-7 w-7" />
          </div>
          <h2 className="mt-5 text-xl font-bold text-slate-900">Dashboard restricted for {roleMeta.label}</h2>
          <p className="mt-2 text-sm text-slate-500">
            Operational BI metrics are available only to <strong className="text-slate-700">Store Manager</strong> and{' '}
            <strong className="text-slate-700">Ops Manager</strong>.
          </p>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <div className="h-32 w-full rounded-2xl bg-slate-200/80 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  const statusChart = Object.entries(stats.byStatus).map(([key, value]) => ({
    name: STATUS_META[key]?.short || key,
    key,
    value,
    fill: STATUS_META[key]?.hex || '#64748B',
  }))

  const classChart = Object.entries(stats.byClass).map(([key, value]) => ({
    key,
    name: key.replace(/_/g, ' '),
    value,
  }))

  const flagChart = Object.entries(stats.byFlag)
    .map(([key, value]) => ({
      key,
      name: formatFlag(key),
      value,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6)

  const priorityChart = ['P1', 'P2', 'P3'].map((p) => ({
    name: p,
    value: stats.byPriority[p] || 0,
    fill: p === 'P1' ? '#EF4444' : p === 'P2' ? '#F59E0B' : '#94A3B8',
  }))

  const allStoreChart = Object.entries(stats.byStore)
    .map(([store, value]) => ({
      name: store,
      value,
    }))
    .sort((a, b) => b.value - a.value)
  const storeChart = allStoreChart.slice(0, 8)
  const hiddenStoreCount = Math.max(0, allStoreChart.length - storeChart.length)

  const bottleneckClear = stats.bottleneck === 'CLEAR'
  const attentionRows = [...filteredRows]
    .sort((a, b) => {
      const aOpen = a.status === 'PENDING_APPROVAL' || a.status === 'NEEDS_INFO' ? 0 : 1
      const bOpen = b.status === 'PENDING_APPROVAL' || b.status === 'NEEDS_INFO' ? 0 : 1
      if (aOpen !== bOpen) return aOpen - bOpen
      return (b.risk_score || 0) - (a.risk_score || 0)
    })
    .slice(0, 8)

  const activeSlice = activePieIdx !== null ? classChart[activePieIdx] : null

  const funnelSteps = [
    {
      label: 'Submitted Intake',
      count: stats.total,
      pct: stats.total ? 100 : 0,
      color: 'from-indigo-500 to-violet-600',
      icon: Inbox,
      targetStatus: 'ALL',
    },
    {
      label: 'Pending Gate',
      count: stats.pending,
      pct: stats.total ? Math.round((stats.pending / stats.total) * 100) : 0,
      color: 'from-amber-400 to-orange-500',
      icon: Clock,
      targetStatus: 'PENDING_APPROVAL',
    },
    {
      label: 'Approved',
      count: stats.completed,
      pct: stats.total ? Math.round((stats.completed / stats.total) * 100) : 0,
      color: 'from-emerald-500 to-teal-500',
      icon: ShieldCheck,
      targetStatus: 'COMPLETED',
    },
    {
      label: 'Rejected',
      count: stats.rejected,
      pct: stats.total ? Math.round((stats.rejected / stats.total) * 100) : 0,
      color: 'from-rose-500 to-pink-500',
      icon: XCircle,
      targetStatus: 'REJECTED',
    },
    {
      label: 'Stopped Safely',
      count: stats.needsInfo + stats.unsupported,
      pct: stats.total ? Math.round(((stats.needsInfo + stats.unsupported) / stats.total) * 100) : 0,
      color: 'from-sky-500 to-slate-500',
      icon: Ban,
      targetStatus: 'NEEDS_INFO',
    },
  ]

  // Plain-English dynamic insight
  const insightText =
    stats.total === 0
      ? 'No cases match the selected filters. Reset filters to view full operations data.'
      : `${stats.total} request${stats.total === 1 ? '' : 's'} analyzed${
          stats.topFlag ? ` · top friction is "${formatFlag(stats.topFlag.key)}" (${stats.topFlag.count})` : ''
        } · ${
          bottleneckClear
            ? 'all human approval queues are clear'
            : `active bottleneck is ${STATUS_META[stats.bottleneck]?.label || stats.bottleneck}`
        } · avg turnaround ${stats.avgTat}h.`

  return (
    <div className="space-y-6">
      {/* Executive Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="relative overflow-hidden rounded-2xl auth-mesh p-6 lg:p-7 text-white shadow-lg"
      >
        <div className="pointer-events-none absolute -top-16 right-8 h-52 w-52 rounded-full bg-indigo-500/25 blur-3xl animate-float-slow" />
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-200 ring-1 ring-white/15 mb-2">
              <Sparkles className="h-3 w-3 text-amber-300" />
              Interactive Control Tower · {roleMeta?.store_id ? `Store ${roleMeta.store_id}` : 'All Stores'}
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight">Operations BI Dashboard</h1>
            <p className="mt-1 text-sm text-slate-300">
              Click any chart bar, donut slice, or filter pill below to slice every KPI and queue item in real time.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            {hasFilters && (
              <motion.button
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400/20 px-3.5 py-2.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-300/30 hover:bg-amber-400/30 transition-all whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Filters
              </motion.button>
            )}
            {biDashboardUrl && (
              <a
                href={biDashboardUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500/90 px-4 py-2.5 text-xs font-semibold text-white ring-1 ring-white/25 hover:bg-indigo-400 transition-all whitespace-nowrap shadow-md"
              >
                Open Databricks AI/BI
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {biDashboardEditUrl && (
              <a
                href={biDashboardEditUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Edit Lakeview Dashboard in Databricks"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2.5 text-xs font-semibold text-slate-200 ring-1 ring-white/20 hover:bg-white/20 transition-all whitespace-nowrap"
              >
                Edit BI
              </a>
            )}
            <button
              onClick={onRefresh}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-semibold text-white ring-1 ring-white/20 backdrop-blur-sm hover:bg-white/20 transition-all whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </motion.div>

      {/* Interactive Cross-Filter Toolbar + Full-Width Auto Insight */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08, duration: 0.35 }}
        className="card-surface p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              Quick Filter
            </span>

            {/* Scalable Store Selector: dropdown when > 5 stores, pills when compact */}
            {availableStores.length > 5 ? (
              <div className="relative inline-flex items-center">
                <select
                  value={storeFilter}
                  onChange={(e) => setStoreFilter(e.target.value)}
                  aria-label="Filter by store"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 pr-8 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
                >
                  <option value="ALL">
                    All Stores ({availableStores.length} stores · {allRows.length} cases)
                  </option>
                  {availableStores.map((st) => (
                    <option key={st.id} value={st.id}>
                      Store {st.id} ({st.count} cases)
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-0.5">
                {[{ id: 'ALL', count: allRows.length }, ...availableStores].map((st) => {
                  const active = storeFilter === st.id
                  return (
                    <button
                      key={st.id}
                      onClick={() => setStoreFilter(st.id)}
                      className={`relative rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="bi-store-pill"
                          transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                          className="absolute inset-0 rounded-lg bg-slate-900"
                        />
                      )}
                      <span className="relative z-10">{st.id === 'ALL' ? 'All Stores' : `Store ${st.id}`}</span>
                    </button>
                  )
                })}
              </div>
            )}

            {/* Priority Toggle */}
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5">
              {['ALL', 'P1', 'P2', 'P3'].map((p) => {
                const active = priorityFilter === p
                return (
                  <button
                    key={p}
                    onClick={() => setPriorityFilter(p)}
                    className={`relative rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="bi-prio-pill"
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-indigo-600"
                      />
                    )}
                    <span className="relative z-10">{p === 'ALL' ? 'All Priority' : p}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <span className="text-[11px] font-semibold text-slate-400 tabular-nums whitespace-nowrap">
            Showing {filteredRows.length} of {allRows.length} cases
          </span>
        </div>

        {/* Full-Width Live Plain-English Insight (never squished!) */}
        <div className="flex items-center gap-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100 px-3.5 py-2.5 text-xs text-indigo-900 w-full">
          <Lightbulb className="h-4 w-4 text-amber-500 shrink-0" />
          <span className="leading-relaxed">{insightText}</span>
        </div>
      </motion.div>

      {/* Active Cross-Filter Chips */}
      <AnimatePresence>
        {hasFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex flex-wrap items-center gap-2 overflow-hidden"
          >
            <span className="text-[11px] font-semibold text-slate-400">Active slice:</span>
            {storeFilter !== 'ALL' && (
              <button
                onClick={() => setStoreFilter('ALL')}
                className="rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-700"
              >
                Store: {storeFilter} ×
              </button>
            )}
            {priorityFilter !== 'ALL' && (
              <button
                onClick={() => setPriorityFilter('ALL')}
                className="rounded-full bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
              >
                Priority: {priorityFilter} ×
              </button>
            )}
            {statusFilter !== 'ALL' && (
              <button
                onClick={() => setStatusFilter('ALL')}
                className="rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-600"
              >
                Status: {STATUS_META[statusFilter]?.short || statusFilter} ×
              </button>
            )}
            {classFilter !== 'ALL' && (
              <button
                onClick={() => setClassFilter('ALL')}
                className="rounded-full bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-700"
              >
                Class: {classFilter.replace(/_/g, ' ')} ×
              </button>
            )}
            {flagFilter !== 'ALL' && (
              <button
                onClick={() => setFlagFilter('ALL')}
                className="rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
              >
                Flag: {formatFlag(flagFilter)} ×
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Primary KPIs with Spring Count-Up */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          index={0}
          title="Total Volume"
          valueNode={<AnimatedNumber value={stats.total} />}
          subtitle={`${stats.completed} completed · ${stats.rejected} rejected`}
          icon={BarChart3}
          accent="indigo"
          active={statusFilter === 'ALL' && hasFilters}
          onClick={hasFilters ? resetFilters : undefined}
        />
        <KpiCard
          index={1}
          title="Pending Approval"
          valueNode={<AnimatedNumber value={stats.pending} />}
          subtitle="Click to isolate open gates"
          icon={Inbox}
          accent={stats.pending > 0 ? 'amber' : 'emerald'}
          active={statusFilter === 'PENDING_APPROVAL'}
          onClick={() => setStatusFilter((s) => (s === 'PENDING_APPROVAL' ? 'ALL' : 'PENDING_APPROVAL'))}
        />
        <KpiCard
          index={2}
          title="Exception Rate"
          valueNode={<AnimatedNumber value={stats.exceptionRate} decimals={1} suffix="%" />}
          subtitle={`${stats.exceptionCount} flagged cases`}
          icon={AlertTriangle}
          accent={stats.exceptionRate >= 50 ? 'rose' : 'amber'}
          active={classFilter === 'EXCEPTION_RETURN'}
          onClick={() => setClassFilter((c) => (c === 'EXCEPTION_RETURN' ? 'ALL' : 'EXCEPTION_RETURN'))}
        />
        <KpiCard
          index={3}
          title="Avg Turnaround"
          valueNode={<AnimatedNumber value={stats.avgTat} decimals={2} suffix="h" />}
          subtitle="Submit to human decision"
          icon={Clock}
          accent="sky"
        />
        <KpiCard
          index={4}
          title="Active Bottleneck"
          valueNode={STATUS_META[stats.bottleneck]?.short || stats.bottleneck}
          subtitle={bottleneckClear ? 'No queue delays' : 'Click to inspect queue'}
          icon={bottleneckClear ? CheckCircle2 : AlertTriangle}
          accent={bottleneckClear ? 'emerald' : 'amber'}
          active={!bottleneckClear && statusFilter === stats.bottleneck}
          onClick={
            !bottleneckClear
              ? () => setStatusFilter((s) => (s === stats.bottleneck ? 'ALL' : stats.bottleneck))
              : undefined
          }
        />
      </div>

      {/* Animated Workflow Flow Funnel ("Easy to Understand at a Glance") */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.22, duration: 0.4 }}
        className="card-surface p-5 lg:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">End-to-End Request Flow</h2>
            <p className="text-xs text-slate-400">How requests move from intake to human resolution — click a stage to filter</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
            <Zap className="h-3.5 w-3.5" />
            Est. <AnimatedNumber value={stats.hoursSaved} decimals={1} suffix=" hrs" /> saved vs. manual triage
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {funnelSteps.map((step, idx) => {
            const Icon = step.icon
            const isSelected = statusFilter === step.targetStatus && step.targetStatus !== 'ALL'
            return (
              <motion.button
                key={step.label}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() =>
                  step.targetStatus === 'ALL'
                    ? setStatusFilter('ALL')
                    : setStatusFilter((s) => (s === step.targetStatus ? 'ALL' : step.targetStatus))
                }
                className={`relative text-left rounded-2xl p-4 border transition-all ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50/50 ring-2 ring-indigo-500/20'
                    : 'border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-indigo-200'
                }`}
              >
                {idx < funnelSteps.length - 1 && (
                  <ArrowRight className="hidden lg:block absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 h-4 w-4 text-slate-300 bg-white rounded-full p-0.5" />
                )}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold text-slate-500">{step.label}</span>
                  <Icon className="h-3.5 w-3.5 text-slate-400" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                    <AnimatedNumber value={step.count} />
                  </span>
                  <span className="text-xs font-semibold text-slate-400 tabular-nums">{step.pct}%</span>
                </div>
                <div className="mt-2.5 h-2 rounded-full bg-slate-200/70 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(step.pct, step.count > 0 ? 8 : 0)}%` }}
                    transition={{ duration: 0.6, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                    className={`h-full rounded-full bg-gradient-to-r ${step.color}`}
                  />
                </div>
              </motion.button>
            )
          })}
        </div>
      </motion.div>

      {/* Interactive Charts Row 1 */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28, duration: 0.4 }}
          className="card-surface p-6 xl:col-span-7"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Cases by Workflow Status</h2>
              <p className="text-xs text-slate-400">Click any bar to toggle a status filter</p>
            </div>
            {statusFilter !== 'ALL' && (
              <button
                onClick={() => setStatusFilter('ALL')}
                className="text-[11px] font-semibold text-indigo-600 hover:underline"
              >
                Clear status
              </button>
            )}
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChart} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(79, 70, 229, 0.06)' }}
                  contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12, boxShadow: '0 8px 24px -6px rgba(15,23,42,0.12)' }}
                />
                <Bar
                  dataKey="value"
                  radius={[10, 10, 0, 0]}
                  maxBarSize={56}
                  animationDuration={650}
                  onClick={(entry) => {
                    if (entry?.key) setStatusFilter((s) => (s === entry.key ? 'ALL' : entry.key))
                  }}
                >
                  {statusChart.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={entry.fill}
                      cursor="pointer"
                      opacity={statusFilter === 'ALL' || statusFilter === entry.key ? 1 : 0.3}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Interactive Centered Donut Chart */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.32, duration: 0.4 }}
          className="card-surface p-6 xl:col-span-5 flex flex-col"
        >
          <div className="flex items-center justify-between mb-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Classification Mix</h2>
              <p className="text-xs text-slate-400">Hover to inspect · click to cross-filter</p>
            </div>
            {classFilter !== 'ALL' && (
              <button
                onClick={() => setClassFilter('ALL')}
                className="text-[11px] font-semibold text-indigo-600 hover:underline"
              >
                Clear
              </button>
            )}
          </div>
          <div className="relative h-56 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={classChart}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={64}
                  outerRadius={92}
                  paddingAngle={4}
                  cornerRadius={6}
                  animationDuration={700}
                  onMouseEnter={(_, idx) => setActivePieIdx(idx)}
                  onMouseLeave={() => setActivePieIdx(null)}
                  onClick={(entry) => {
                    if (entry?.key) setClassFilter((c) => (c === entry.key ? 'ALL' : entry.key))
                  }}
                >
                  {classChart.map((item, idx) => (
                    <Cell
                      key={idx}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                      cursor="pointer"
                      opacity={
                        (activePieIdx === null || activePieIdx === idx) &&
                        (classFilter === 'ALL' || classFilter === item.key)
                          ? 1
                          : 0.32
                      }
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <div className="text-3xl font-extrabold text-slate-900 tabular-nums leading-none">
                <AnimatedNumber value={activeSlice ? activeSlice.value : stats.total} />
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 max-w-[105px] truncate">
                {activeSlice ? activeSlice.name : 'Total Cases'}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-1.5 pt-2 mt-auto">
            {classChart.map((item, idx) => {
              const selected = classFilter === item.key
              return (
                <button
                  key={item.key}
                  onMouseEnter={() => setActivePieIdx(idx)}
                  onMouseLeave={() => setActivePieIdx(null)}
                  onClick={() => setClassFilter((c) => (c === item.key ? 'ALL' : item.key))}
                  className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-xs transition-colors ${
                    selected ? 'bg-indigo-50 ring-1 ring-indigo-300' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2 text-slate-700 font-medium">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                    />
                    {item.name}
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {item.value}{' '}
                    <span className="text-[10px] font-normal text-slate-400">
                      ({stats.total ? Math.round((item.value / stats.total) * 100) : 0}%)
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </motion.div>
      </div>

      {/* Interactive Charts Row 2 */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.36, duration: 0.4 }}
          className="card-surface p-6 xl:col-span-6"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Top Exception Drivers</h2>
              <p className="text-xs text-slate-400">Click any driver bar to see matching cases</p>
            </div>
            {flagFilter !== 'ALL' && (
              <button
                onClick={() => setFlagFilter('ALL')}
                className="text-[11px] font-semibold text-indigo-600 hover:underline"
              >
                Clear flag
              </button>
            )}
          </div>
          {flagChart.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No exception flags in the current slice.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={flagChart} layout="vertical" margin={{ top: 0, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={135} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
                  <Bar
                    dataKey="value"
                    radius={[0, 8, 8, 0]}
                    maxBarSize={26}
                    animationDuration={650}
                    onClick={(entry) => {
                      if (entry?.key) setFlagFilter((f) => (f === entry.key ? 'ALL' : entry.key))
                    }}
                  >
                    {flagChart.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={flagFilter === entry.key ? '#4338CA' : '#6366F1'}
                        cursor="pointer"
                        opacity={flagFilter === 'ALL' || flagFilter === entry.key ? 1 : 0.35}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 xl:col-span-6">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.4 }}
            className="card-surface p-6"
          >
            <div className="mb-4">
              <h2 className="text-sm font-bold text-slate-900">Priority Load</h2>
              <p className="text-xs text-slate-400">Click bar to filter urgency</p>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityChart} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
                  <Bar
                    dataKey="value"
                    radius={[10, 10, 0, 0]}
                    maxBarSize={44}
                    animationDuration={650}
                    onClick={(entry) => {
                      if (entry?.name) setPriorityFilter((p) => (p === entry.name ? 'ALL' : entry.name))
                    }}
                  >
                    {priorityChart.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={entry.fill}
                        cursor="pointer"
                        opacity={priorityFilter === 'ALL' || priorityFilter === entry.name ? 1 : 0.3}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.44, duration: 0.4 }}
            className="card-surface p-6"
          >
            <div className="mb-4">
              <h2 className="text-sm font-bold text-slate-900">
                {hiddenStoreCount > 0 ? 'Top 8 Stores by Volume' : 'Volume by Store'}
              </h2>
              <p className="text-xs text-slate-400">
                {hiddenStoreCount > 0
                  ? `+${hiddenStoreCount} more stores in dropdown above`
                  : 'Click bar to filter store'}
              </p>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={storeChart} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} interval={0} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }} />
                  <Bar
                    dataKey="value"
                    radius={[10, 10, 0, 0]}
                    maxBarSize={40}
                    animationDuration={650}
                    onClick={(entry) => {
                      if (entry?.name) setStoreFilter((s) => (s === entry.name ? 'ALL' : entry.name))
                    }}
                  >
                    {storeChart.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill="#0EA5E9"
                        cursor="pointer"
                        opacity={storeFilter === 'ALL' || storeFilter === entry.name ? 1 : 0.3}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Executive Secondary Risk Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-surface px-5 py-4 flex items-center gap-4">
          <RiskRingMini score={Math.round(stats.avgRisk || 0)} size={48} />
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Average Risk Score</div>
            <div className="text-lg font-extrabold text-slate-900 tabular-nums">
              <AnimatedNumber value={stats.avgRisk} decimals={1} suffix=" / 100" />
            </div>
          </div>
        </div>
        <div className="card-surface px-5 py-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Needs Information</div>
            <div className="text-lg font-extrabold text-sky-600 tabular-nums">
              <AnimatedNumber value={stats.needsInfo} />
            </div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </div>
        <div className="card-surface px-5 py-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Unsupported Blocked</div>
            <div className="text-lg font-extrabold text-slate-700 tabular-nums">
              <AnimatedNumber value={stats.unsupported} />
            </div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <Gauge className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Animated Priority Attention Queue */}
      <motion.div
        layout
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.48, duration: 0.4 }}
        className="card-surface overflow-hidden"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-6 py-4 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Priority Attention Queue{' '}
              <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                {attentionRows.length}
              </span>
            </h2>
            <p className="text-xs text-slate-400">Dynamically filtered from your active chart selections — click any row to inspect</p>
          </div>
          <span className="text-[11px] text-slate-400">*Est. 8 min saved per case vs. manual email triage</span>
        </div>
        {attentionRows.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">
            No cases match the active filter slice.{' '}
            <button onClick={resetFilters} className="font-semibold text-indigo-600 hover:underline">
              Reset filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-2.5">Case</th>
                  <th className="px-4 py-2.5">Store</th>
                  <th className="px-4 py-2.5">Amount</th>
                  <th className="px-4 py-2.5">Priority</th>
                  <th className="px-4 py-2.5 text-center">Risk</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                <AnimatePresence mode="popLayout">
                  {attentionRows.map((row) => (
                    <motion.tr
                      key={row.request_id}
                      layout
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 6 }}
                      transition={{ duration: 0.2 }}
                      onClick={() => onOpenCase(row.request_id)}
                      className="cursor-pointer hover:bg-indigo-50/50 transition-colors"
                    >
                      <td className="px-6 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                        {row.request_id}{' '}
                        <span className="font-normal text-slate-400 ml-1">{row.order_id || ''}</span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-600">{row.store_id}</td>
                      <td className="px-4 py-3 tabular-nums font-semibold text-slate-800">{formatCurrency(row.amount)}</td>
                      <td className="px-4 py-3"><PriorityBadge priority={row.priority} /></td>
                      <td className="px-4 py-3 text-center"><RiskRingMini score={row.risk_score} size={36} /></td>
                      <td className="px-4 py-3"><StatusPill status={row.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <ArrowUpRight className="inline h-4 w-4 text-slate-300" />
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </motion.div>
    </div>
  )
}
