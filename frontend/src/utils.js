export const STATUS_META = {
  PENDING_APPROVAL: {
    label: 'Pending Approval',
    short: 'Pending',
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    ring: 'ring-amber-600/20',
    dot: 'bg-amber-500',
    hex: '#F59E0B',
  },
  COMPLETED: {
    label: 'Completed',
    short: 'Completed',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    ring: 'ring-emerald-600/20',
    dot: 'bg-emerald-500',
    hex: '#10B981',
  },
  REJECTED: {
    label: 'Rejected',
    short: 'Rejected',
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    ring: 'ring-rose-600/20',
    dot: 'bg-rose-500',
    hex: '#EF4444',
  },
  NEEDS_INFO: {
    label: 'Needs Info',
    short: 'Needs Info',
    bg: 'bg-sky-50',
    text: 'text-sky-700',
    ring: 'ring-sky-600/20',
    dot: 'bg-sky-500',
    hex: '#0EA5E9',
  },
  UNSUPPORTED: {
    label: 'Unsupported',
    short: 'Unsupported',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    ring: 'ring-slate-500/20',
    dot: 'bg-slate-400',
    hex: '#64748B',
  },
  CLEAR: {
    label: 'Clear',
    short: 'Clear',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    ring: 'ring-emerald-600/20',
    dot: 'bg-emerald-500',
    hex: '#10B981',
  },
}

export const PRIORITY_META = {
  P1: { label: 'P1 · Critical', bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500', ring: 'ring-rose-600/20' },
  P2: { label: 'P2 · Elevated', bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', ring: 'ring-amber-600/20' },
  P3: { label: 'P3 · Standard', bg: 'bg-slate-100', text: 'text-slate-600', dot: 'bg-slate-400', ring: 'ring-slate-500/20' },
}

export const ACTION_LABEL = {
  CONFIRM_STANDARD_RETURN: 'Confirm Standard Return',
  ROUTE_TO_MANAGER: 'Route to Manager Review',
  REQUEST_MORE_INFO: 'Request Missing Information',
  DECLINE_UNSUPPORTED: 'Decline Unsupported Request',
}

export function formatFlag(flag) {
  return String(flag || '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '—'
  const n = Number(value)
  if (Number.isNaN(n)) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(n)
}

export function formatTimestamp(ts) {
  if (!ts) return '—'
  const clean = String(ts).replace('T', ' ').slice(0, 19)
  return clean
}

export function initials(name) {
  if (!name) return '?'
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('')
}

export function riskColor(score) {
  const n = Number(score || 0)
  if (n >= 70) return { stroke: '#EF4444', text: 'text-rose-600', bg: 'bg-rose-500', label: 'High Risk' }
  if (n >= 35) return { stroke: '#F59E0B', text: 'text-amber-600', bg: 'bg-amber-500', label: 'Elevated Risk' }
  if (n === 0) return { stroke: '#94A3B8', text: 'text-slate-500', bg: 'bg-slate-400', label: 'Out of Scope' }
  return { stroke: '#10B981', text: 'text-emerald-600', bg: 'bg-emerald-500', label: 'Low Risk' }
}

export function downloadCsvWithRole(url, role, filename) {
  return fetch(url, { headers: { 'X-Role': role } })
    .then((res) => {
      if (!res.ok) throw new Error('Unable to export CSV')
      return res.blob()
    })
    .then((blob) => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(a.href)
    })
}
