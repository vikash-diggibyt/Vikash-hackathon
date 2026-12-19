import React, { useMemo, useState } from 'react'
import {
  Database,
  Shield,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Search,
  DollarSign,
  AlertTriangle,
  Calendar,
  FileCheck,
  Store,
  CreditCard,
  X,
} from 'lucide-react'
import { formatCurrency } from '../utils'

function daysSince(dateStr, asOfStr) {
  if (!dateStr) return null
  const start = new Date(`${dateStr}T00:00:00`)
  const end = asOfStr ? new Date(`${asOfStr}T00:00:00`) : new Date('2026-12-19T00:00:00')
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)))
}

export function ReferencePage({ orders, policies, roleMeta, asOfDate, onStartReturn }) {
  const [tab, setTab] = useState('orders')
  const [search, setSearch] = useState('')
  const [storeFilter, setStoreFilter] = useState('ALL')
  const [receiptFilter, setReceiptFilter] = useState('ALL')
  const [selectedOrder, setSelectedOrder] = useState(null)

  const policyMap = useMemo(() => {
    const map = {}
    for (const p of policies || []) map[p.store_id] = p
    return map
  }, [policies])

  const stores = useMemo(() => [...new Set((orders || []).map((o) => o.store_id))].sort(), [orders])

  const stats = useMemo(() => {
    const total = orders.length
    const avgVal = total ? orders.reduce((s, o) => s + Number(o.amount || 0), 0) / total : 0
    const missingReceipts = orders.filter((o) => !o.receipt_present).length
    const flaggedOrders = orders.filter((o) => {
      const p = policyMap[o.store_id]
      if (!p) return false
      const age = daysSince(o.purchase_date, asOfDate)
      return (
        (age !== null && age > p.return_window_days) ||
        Number(o.amount) > Number(p.auto_review_amount_limit) ||
        (p.receipt_required && !o.receipt_present)
      )
    }).length
    return { total, avgVal, missingReceipts, flaggedOrders }
  }, [orders, policyMap, asOfDate])

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (orders || []).filter((o) => {
      if (storeFilter !== 'ALL' && o.store_id !== storeFilter) return false
      if (receiptFilter === 'YES' && !o.receipt_present) return false
      if (receiptFilter === 'NO' && o.receipt_present) return false
      if (!q) return true
      return [o.order_id, o.sku, o.product_name, o.customer_name, o.customer_id, o.store_id]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [orders, search, storeFilter, receiptFilter])

  function evaluateEligibility(order) {
    const p = policyMap[order.store_id]
    if (!p) return { status: 'Unknown', tone: 'slate', checks: [] }
    const age = daysSince(order.purchase_date, asOfDate)
    const inWindow = age !== null && age <= p.return_window_days
    const withinLimit = Number(order.amount) <= Number(p.auto_review_amount_limit)
    const receiptOk = !p.receipt_required || Boolean(order.receipt_present)
    const issues = [!inWindow, !withinLimit, !receiptOk].filter(Boolean).length
    return {
      status: issues === 0 ? 'In Policy' : `${issues} Exception${issues > 1 ? 's' : ''}`,
      tone: issues === 0 ? 'emerald' : 'amber',
      age,
      checks: [
        {
          label: 'Return Window',
          ok: inWindow,
          detail: `${age}d old vs ${p.return_window_days}d limit`,
        },
        {
          label: 'Amount Limit',
          ok: withinLimit,
          detail: `${formatCurrency(order.amount)} vs ${formatCurrency(p.auto_review_amount_limit)}`,
        },
        {
          label: 'Receipt Check',
          ok: receiptOk,
          detail: order.receipt_present ? 'Verified on file' : 'Missing on order',
        },
      ],
    }
  }

  return (
    <div className="animate-fade-in space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">ERP Orders & Store Policies</h1>
          <p className="mt-1 text-sm text-slate-500">
            Interactive synthetic reference catalog with live policy eligibility checks as of{' '}
            <strong className="text-slate-700">{asOfDate || '2026-12-19'}</strong>.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            onClick={() => setTab('orders')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
              tab === 'orders' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            ERP Orders ({orders.length})
          </button>
          <button
            onClick={() => setTab('policies')}
            className={`flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
              tab === 'policies' ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            Store Policies ({policies.length})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Reference Orders</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">{stats.total}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Database className="h-5 w-5" />
          </div>
        </div>
        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Avg Order Value</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">{formatCurrency(stats.avgVal)}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <DollarSign className="h-5 w-5" />
          </div>
        </div>
        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Missing Receipts</div>
            <div className="mt-1 text-2xl font-extrabold text-rose-600 tabular-nums">{stats.missingReceipts}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <XCircle className="h-5 w-5" />
          </div>
        </div>
        <div className="card-surface p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Would Trigger Review</div>
            <div className="mt-1 text-2xl font-extrabold text-amber-600 tabular-nums">{stats.flaggedOrders}</div>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </div>
      </div>

      {tab === 'orders' ? (
        <div className="card-surface overflow-hidden">
          {/* Filter Bar */}
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center md:justify-between bg-slate-50/40">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order ID, product, SKU, or customer…"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={storeFilter}
                onChange={(e) => setStoreFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Stores</option>
                {stores.map((s) => (
                  <option key={s} value={s}>
                    Store {s}
                  </option>
                ))}
              </select>
              <select
                value={receiptFilter}
                onChange={(e) => setReceiptFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Receipt States</option>
                <option value="YES">Receipt Verified</option>
                <option value="NO">Receipt Missing</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Order</th>
                  <th className="px-4 py-3">Product & SKU</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Store</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Purchase Age</th>
                  <th className="px-4 py-3">Policy Check</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredOrders.map((o) => {
                  const elig = evaluateEligibility(o)
                  return (
                    <tr
                      key={o.order_id}
                      onClick={() => setSelectedOrder(o)}
                      className="group cursor-pointer hover:bg-indigo-50/40 transition-colors"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900 group-hover:text-indigo-700">{o.order_id}</div>
                        <div className="flex items-center gap-1 text-[11px] text-slate-400">
                          <CreditCard className="h-3 w-3" /> {o.payment_method}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800">{o.product_name}</div>
                        <div className="font-mono text-[11px] text-slate-400">{o.sku}</div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-medium text-slate-800">{o.customer_name}</div>
                        <div className="font-mono text-[11px] text-slate-400">{o.customer_id}</div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          <Store className="h-3 w-3 text-slate-400" />
                          {o.store_id}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatCurrency(o.amount)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="text-xs font-semibold text-slate-700 tabular-nums">{elig.age} days ago</div>
                        <div className="font-mono text-[11px] text-slate-400">{o.purchase_date}</div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
                            elig.tone === 'emerald'
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                              : 'bg-amber-50 text-amber-700 ring-amber-600/20'
                          }`}
                        >
                          {elig.tone === 'emerald' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <AlertTriangle className="h-3 w-3" />
                          )}
                          {elig.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {roleMeta?.can_submit ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              onStartReturn(o)
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-600 hover:text-white transition-colors"
                          >
                            Start Return
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-indigo-600 opacity-70 group-hover:opacity-100">
                            Inspect →
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Upgraded Store Policy Rulebook Cards */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {policies.map((p) => {
            const linked = (orders || []).filter((o) => o.store_id === p.store_id)
            const windowPct = Math.min(100, (Number(p.return_window_days) / 45) * 100)
            const limitPct = Math.min(100, (Number(p.auto_review_amount_limit) / 250) * 100)
            return (
              <div key={p.policy_id} className="card-surface overflow-hidden">
                <div className="bg-gradient-to-r from-[#0F172A] to-indigo-950 p-6 text-white flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-widest text-indigo-300">
                      {p.policy_id}
                    </div>
                    <h3 className="mt-1 text-xl font-extrabold tracking-tight">Store {p.store_id} Rulebook</h3>
                  </div>
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
                    <Shield className="h-6 w-6 text-indigo-200" />
                  </div>
                </div>

                <div className="p-6 space-y-5">
                  <p className="text-sm text-slate-600 leading-relaxed">{p.notes}</p>

                  {/* Visual Threshold Meters */}
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                          <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                          Return Window
                        </span>
                        <span className="font-bold text-slate-900 tabular-nums">{p.return_window_days} days</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                          style={{ width: `${windowPct}%` }}
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                          <DollarSign className="h-3.5 w-3.5 text-emerald-500" />
                          Auto-Review Amount Cap
                        </span>
                        <span className="font-bold text-slate-900 tabular-nums">
                          {formatCurrency(p.auto_review_amount_limit)}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
                          style={{ width: `${limitPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Max Returns / 30d
                      </div>
                      <div className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums">
                        {p.max_returns_30d} returns
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Receipt Requirement
                      </div>
                      <div className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                        <FileCheck className={`h-4 w-4 ${p.receipt_required ? 'text-emerald-600' : 'text-slate-400'}`} />
                        {p.receipt_required ? 'Mandatory' : 'Optional'}
                      </div>
                    </div>
                  </div>

                  {/* Linked Orders */}
                  <div className="pt-3 border-t border-slate-100">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      Orders Governed by {p.policy_id} ({linked.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {linked.map((o) => (
                        <button
                          key={o.order_id}
                          onClick={() => setSelectedOrder(o)}
                          className="rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-mono font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-indigo-50 hover:text-indigo-700 hover:ring-indigo-300 transition-colors"
                        >
                          {o.order_id} · {o.product_name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Order Policy Eligibility Drawer */}
      {selectedOrder && (() => {
        const elig = evaluateEligibility(selectedOrder)
        const p = policyMap[selectedOrder.store_id]
        return (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => setSelectedOrder(null)} />
            <div className="relative z-10 flex w-full max-w-md flex-col bg-white shadow-2xl border-l border-slate-200 animate-fade-in overflow-y-auto">
              <div className="flex items-start justify-between border-b border-slate-100 p-6">
                <div>
                  <div className="font-mono text-lg font-extrabold text-slate-900">{selectedOrder.order_id}</div>
                  <div className="text-sm font-medium text-slate-500 mt-0.5">{selectedOrder.product_name}</div>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 p-6 space-y-5">
                <div
                  className={`rounded-2xl p-4 border ${
                    elig.tone === 'emerald'
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Policy Eligibility Simulation
                  </div>
                  <div className="mt-1 text-lg font-extrabold text-slate-900">{elig.status}</div>
                  <div className="mt-0.5 text-xs text-slate-600">Evaluated against {p?.policy_id} ({selectedOrder.store_id})</div>
                </div>

                <div className="space-y-2.5">
                  {elig.checks.map((c) => (
                    <div
                      key={c.label}
                      className={`flex items-center justify-between rounded-xl px-4 py-3 border text-xs ${
                        c.ok
                          ? 'bg-emerald-50/50 border-emerald-200/70'
                          : 'bg-rose-50/50 border-rose-200/70'
                      }`}
                    >
                      <span className="font-bold text-slate-800">{c.label}</span>
                      <span className={`inline-flex items-center gap-1 font-semibold ${c.ok ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {c.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                        {c.detail}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-400">Customer</div>
                    <div className="font-semibold text-slate-900 mt-0.5">{selectedOrder.customer_name}</div>
                    <div className="font-mono text-[10px] text-slate-400">{selectedOrder.customer_id}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-400">SKU</div>
                    <div className="font-mono font-bold text-slate-900 mt-0.5">{selectedOrder.sku}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-400">Amount</div>
                    <div className="font-bold text-slate-900 tabular-nums mt-0.5">{formatCurrency(selectedOrder.amount)}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="text-slate-400">Payment</div>
                    <div className="font-semibold text-slate-900 mt-0.5">{selectedOrder.payment_method}</div>
                  </div>
                </div>
              </div>
              {roleMeta?.can_submit && (
                <div className="p-5 border-t border-slate-100 bg-slate-50/70">
                  <button
                    onClick={() => {
                      const ord = selectedOrder
                      setSelectedOrder(null)
                      onStartReturn(ord)
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-md hover:from-indigo-700 hover:to-violet-700"
                  >
                    Launch Return for {selectedOrder.order_id}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )
      })()}
    </div>
  )
}
