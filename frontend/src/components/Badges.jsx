import React, { useState, useId } from 'react'
import {
  Check,
  AlertTriangle,
  Clock,
  X,
  Ban,
  HelpCircle,
  Sparkles,
  FileSearch,
  Database,
  Gauge,
  ShieldCheck,
  Inbox,
} from 'lucide-react'
import { STATUS_META, PRIORITY_META, formatFlag, riskColor } from '../utils'

export function StatusPill({ status, size = 'sm' }) {
  const m = STATUS_META[status] || STATUS_META.UNSUPPORTED
  const pad = size === 'lg' ? 'px-3 py-1.5 text-xs font-semibold' : 'px-2.5 py-1 text-[11px] font-semibold'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full ring-1 ring-inset ${m.bg} ${m.text} ${m.ring} ${pad} whitespace-nowrap`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot} ${status === 'PENDING_APPROVAL' ? 'animate-pulse' : ''}`} />
      {m.label}
    </span>
  )
}

export function PriorityBadge({ priority }) {
  const m = PRIORITY_META[priority] || PRIORITY_META.P3
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-bold ring-1 ring-inset ${m.bg} ${m.text} ${m.ring} whitespace-nowrap`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {priority || 'P3'}
    </span>
  )
}

export function FlagChip({ flag }) {
  const isCritical = ['OUTSIDE_WINDOW', 'AMOUNT_ABOVE_LIMIT', 'SKU_MISMATCH', 'ORDER_NOT_FOUND'].includes(flag)
  const isNeutral = flag === 'UNSUPPORTED_REQUEST'
  const style = isNeutral
    ? 'bg-slate-100 text-slate-600 ring-slate-500/20'
    : isCritical
      ? 'bg-rose-50 text-rose-700 ring-rose-600/20'
      : 'bg-amber-50 text-amber-700 ring-amber-600/20'
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset whitespace-nowrap ${style}`}
    >
      {isNeutral ? <Ban className="h-3 w-3 shrink-0" /> : <AlertTriangle className="h-3 w-3 shrink-0" />}
      {formatFlag(flag)}
    </span>
  )
}

export function RiskBar({ score }) {
  const n = Math.max(0, Math.min(100, Number(score || 0)))
  const rc = riskColor(n)
  return (
    <div className="flex items-center gap-2 min-w-[96px]" title={`Risk score ${n} / 100 — ${rc.label}`}>
      <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${rc.bg}`}
          style={{ width: `${Math.max(n, 4)}%` }}
        />
      </div>
      <span className={`text-xs font-bold tabular-nums w-7 text-right ${rc.text}`}>{n}</span>
    </div>
  )
}

/* Crisp compact circular ring badge for tables & cards */
export function RiskRingMini({ score, size = 38 }) {
  const n = Math.max(0, Math.min(100, Number(score || 0)))
  const rc = riskColor(n)
  const sw = 4
  const r = (size - sw) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (n / 100) * circ
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center group"
      style={{ width: size, height: size }}
      title={`Risk ${n}/100 · ${rc.label}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 block">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E2E8F0" strokeWidth={sw} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={rc.stroke}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <span className={`absolute text-[11px] font-extrabold tabular-nums leading-none ${rc.text}`}>
        {n}
      </span>
    </div>
  )
}

/* Upgraded interactive radial Risk Gauge with gradient stroke, ticks, glow & hover details */
export function RiskGauge({ score, size = 148, factorCount = null }) {
  const [hovered, setHovered] = useState(false)
  const gradId = useId().replace(/:/g, '')
  const n = Math.max(0, Math.min(100, Number(score || 0)))
  const rc = riskColor(n)

  const strokeWidth = Math.max(9, Math.round(size * 0.09))
  const pad = 10
  const r = (size - strokeWidth - pad) / 2
  const cx = size / 2
  const cy = size / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (n / 100) * circ

  const gradientStops =
    n >= 70
      ? ['#F97316', '#EF4444']
      : n >= 35
        ? ['#FBBF24', '#F59E0B']
        : n === 0
          ? ['#CBD5E1', '#94A3B8']
          : ['#34D399', '#10B981']

  // Subtle tick marks around outer track
  const ticks = Array.from({ length: 20 }, (_, idx) => {
    const angle = (idx / 20) * Math.PI * 2 - Math.PI / 2
    const inner = r + strokeWidth / 2 + 2
    const outer = inner + (idx % 5 === 0 ? 4 : 2)
    return {
      x1: cx + Math.cos(angle) * inner,
      y1: cy + Math.sin(angle) * inner,
      y2: cy + Math.sin(angle) * outer,
      x2: cx + Math.cos(angle) * outer,
      major: idx % 5 === 0,
    }
  })

  const numberClass = size >= 120 ? 'text-3xl' : size >= 96 ? 'text-2xl' : 'text-lg'
  const showTicks = size >= 110

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative inline-flex shrink-0 items-center justify-center cursor-default select-none transition-transform duration-200 hover:scale-[1.03]"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block overflow-visible">
        <defs>
          <linearGradient id={`rg-${gradId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={gradientStops[0]} />
            <stop offset="100%" stopColor={gradientStops[1]} />
          </linearGradient>
          <filter id={`glow-${gradId}`} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation={hovered ? 4 : 2} result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Soft inner backdrop circle */}
        <circle cx={cx} cy={cy} r={r - strokeWidth / 2 - 2} fill="#F8FAFC" />

        {/* Subtle ticks */}
        {showTicks &&
          ticks.map((t, i) => (
            <line
              key={i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.major ? '#94A3B8' : '#CBD5E1'}
              strokeWidth={t.major ? 1.5 : 1}
              strokeLinecap="round"
            />
          ))}

        {/* Track */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={strokeWidth}
          transform={`rotate(-90 ${cx} ${cy})`}
        />

        {/* Animated Gradient Arc */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={`url(#rg-${gradId})`}
          strokeWidth={hovered ? strokeWidth + 1.5 : strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          filter={n > 0 ? `url(#glow-${gradId})` : undefined}
          transform={`rotate(-90 ${cx} ${cy})`}
          className="transition-all duration-700 ease-out"
        />
      </svg>

      {/* Centered Content */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className={`${numberClass} font-extrabold tabular-nums leading-none ${rc.text}`}>{n}</span>
        <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
          {hovered && factorCount !== null ? `${factorCount} signals` : rc.label}
        </span>
      </div>
    </div>
  )
}

export function WorkflowStepper({ status }) {
  const isUnsupported = status === 'UNSUPPORTED'
  const isNeedsInfo = status === 'NEEDS_INFO'
  const isPending = status === 'PENDING_APPROVAL'
  const isCompleted = status === 'COMPLETED'
  const isRejected = status === 'REJECTED'

  const steps = [
    {
      title: 'Submitted',
      subtitle: 'Intake logged',
      icon: Inbox,
      state: 'done',
    },
    {
      title: 'Extracted',
      subtitle: isNeedsInfo ? 'Missing fields' : 'Facts parsed',
      icon: FileSearch,
      state: isUnsupported ? 'halted' : isNeedsInfo ? 'warning' : 'done',
    },
    {
      title: 'ERP & Policy',
      subtitle: isUnsupported ? 'Skipped' : isNeedsInfo ? 'Paused' : 'Verified',
      icon: Database,
      state: isUnsupported ? 'muted' : isNeedsInfo ? 'warning' : 'done',
    },
    {
      title: 'Risk Scored',
      subtitle: isUnsupported ? 'Out of scope' : 'Explained',
      icon: Gauge,
      state: isUnsupported ? 'muted' : isNeedsInfo ? 'warning' : 'done',
    },
    {
      title: 'AI Advised',
      subtitle: 'Read-only',
      icon: Sparkles,
      state: 'done',
    },
    {
      title: isCompleted
        ? 'Approved'
        : isRejected
          ? 'Rejected'
          : isUnsupported
            ? 'Stopped'
            : isNeedsInfo
              ? 'Info Needed'
              : 'Manager Gate',
      subtitle: isCompleted
        ? 'Refund open'
        : isRejected
          ? 'Closed'
          : isPending
            ? 'Awaiting human'
            : isUnsupported
              ? 'No path'
              : 'Needs input',
      icon: isCompleted
        ? ShieldCheck
        : isRejected
          ? X
          : isUnsupported
            ? Ban
            : isNeedsInfo
              ? HelpCircle
              : Clock,
      state: isCompleted
        ? 'done'
        : isRejected
          ? 'rejected'
          : isPending
            ? 'active'
            : isUnsupported
              ? 'halted'
              : 'warning',
    },
  ]

  const nodeStyles = {
    done: 'bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-sm shadow-emerald-500/30',
    active: 'bg-gradient-to-br from-amber-400 to-amber-500 text-white animate-pulse-ring',
    warning: 'bg-gradient-to-br from-sky-400 to-sky-600 text-white shadow-sm shadow-sky-500/30',
    rejected: 'bg-gradient-to-br from-rose-500 to-rose-600 text-white shadow-sm shadow-rose-500/30',
    halted: 'bg-slate-400 text-white',
    muted: 'bg-slate-100 text-slate-400 ring-1 ring-slate-200',
  }

  return (
    <div className="card-surface p-5 lg:p-6">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 lg:gap-2">
        {steps.map((step, idx) => {
          const Icon = step.state === 'done' && idx < 5 ? Check : step.icon
          const isLast = idx === steps.length - 1
          return (
            <div key={step.title} className="relative flex flex-col items-center text-center">
              {/* Connector line on desktop */}
              {!isLast && (
                <div
                  className={`hidden lg:block absolute top-5 left-[calc(50%+24px)] right-[calc(-50%+24px)] h-0.5 rounded-full ${
                    step.state === 'done' ? 'bg-emerald-400' : 'bg-slate-200'
                  }`}
                />
              )}
              <div
                className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 ${nodeStyles[step.state]}`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="mt-2.5 text-xs font-bold text-slate-900">{step.title}</div>
              <div className="text-[11px] text-slate-500">{step.subtitle}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
