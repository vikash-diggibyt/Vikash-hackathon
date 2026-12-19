import React, { useState } from 'react'
import {
  ArrowLeft,
  Download,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  FileText,
  Database,
  Gauge,
  Ban,
  Send,
  Loader2,
  Check,
  X,
  Lock,
} from 'lucide-react'
import { api } from '../api'
import {
  StatusPill,
  PriorityBadge,
  FlagChip,
  RiskGauge,
  WorkflowStepper,
} from '../components/Badges'
import {
  ACTION_LABEL,
  formatCurrency,
  formatTimestamp,
  downloadCsvWithRole,
} from '../utils'

const AUDIT_ICON_META = {
  SUBMIT: { icon: Send, bg: 'bg-indigo-100', text: 'text-indigo-600' },
  EXTRACT: { icon: FileText, bg: 'bg-sky-100', text: 'text-sky-600' },
  CLASSIFY: { icon: Gauge, bg: 'bg-amber-100', text: 'text-amber-600' },
  AI_SUGGEST: { icon: Sparkles, bg: 'bg-violet-100', text: 'text-violet-600' },
  APPROVED: { icon: CheckCircle2, bg: 'bg-emerald-100', text: 'text-emerald-600' },
  REJECTED: { icon: XCircle, bg: 'bg-rose-100', text: 'text-rose-600' },
  DENY: { icon: Ban, bg: 'bg-rose-100', text: 'text-rose-600' },
  STATUS: { icon: Clock, bg: 'bg-slate-100', text: 'text-slate-600' },
}

const QUICK_NOTES_APPROVE = [
  'Within policy window and verified receipt. Approved for refund.',
  'Exception reviewed by store manager. Approved as customer goodwill.',
]

const QUICK_NOTES_REJECT = [
  'Outside store return window and exceeds auto-review limit.',
  'Required receipt missing; unable to verify purchase.',
]

export function CaseDetailPage({ caseData, role, roleMeta, onBack, onUpdated, notify }) {
  const [note, setNote] = useState('')
  const [deciding, setDeciding] = useState(null) // 'APPROVED' | 'REJECTED' | null

  if (!caseData) return null

  const order = caseData.order
  const policy = caseData.policy
  const flags = caseData.exception_flags || []
  const riskFactors = caseData.risk_factors || []
  const audit = caseData.audit || []

  const canDecide =
    roleMeta?.can_approve &&
    caseData.status === 'PENDING_APPROVAL' &&
    (!roleMeta.store_id || roleMeta.store_id === caseData.store_id)

  const skuMatch = order && caseData.sku ? order.sku === caseData.sku : null
  const amountMatch =
    order && caseData.amount !== null && caseData.amount !== undefined
      ? Math.abs(Number(order.amount) - Number(caseData.amount)) <= 0.01
      : null
  const receiptOk = order ? Boolean(order.receipt_present) && !flags.includes('MISSING_RECEIPT') : null

  async function handleDecision(decision) {
    if (!note.trim()) {
      notify('error', 'Please enter a short decision note for the audit trail.')
      return
    }
    setDeciding(decision)
    try {
      const updated = await api.decideCase(role, caseData.request_id, decision, note.trim())
      onUpdated?.(updated)
      setNote('')
      notify(
        decision === 'APPROVED' ? 'success' : 'warning',
        decision === 'APPROVED'
          ? `Approved ${caseData.request_id}. Case moved to COMPLETED.`
          : `Rejected ${caseData.request_id}. No refund path opened.`
      )
    } catch (err) {
      notify('error', err.message)
    } finally {
      setDeciding(null)
    }
  }

  return (
    <div className="animate-fade-in space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1.5">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Case Queue
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{caseData.request_id}</h1>
            <StatusPill status={caseData.status} size="lg" />
            <PriorityBadge priority={caseData.priority} />
            <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
              Store {caseData.store_id || '—'}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Submitted by <strong className="text-slate-700">{caseData.requester_name}</strong> ({caseData.requester_role}) ·{' '}
            <span className="tabular-nums">{formatTimestamp(caseData.created_at)}</span>
          </p>
        </div>
        <button
          onClick={() =>
            downloadCsvWithRole(api.auditCsvUrl(caseData.request_id), role, `${caseData.request_id}_audit.csv`)
              .then(() => notify('success', 'Audit trail CSV downloaded'))
              .catch((err) => notify('error', err.message))
          }
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-soft hover:bg-slate-50 transition-colors self-start"
        >
          <Download className="h-3.5 w-3.5" />
          Export Audit CSV
        </button>
      </div>

      {/* Workflow Stepper */}
      <WorkflowStepper status={caseData.status} />

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Column: Verification + Source Document */}
        <div className="xl:col-span-7 space-y-6">
          {/* Side-by-Side Verification Card */}
          <div className="card-surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">Extracted Facts vs. ERP & Policy</h2>
              </div>
              {flags.length === 0 && caseData.status !== 'UNSUPPORTED' && caseData.status !== 'NEEDS_INFO' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <Check className="h-3 w-3" /> All Checks Passed
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3 text-left">Field</th>
                    <th className="py-2 px-3 text-left">Extracted Request</th>
                    <th className="py-2 px-3 text-left">Reference ERP / Policy</th>
                    <th className="py-2 pl-3 text-right">Check</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  <tr>
                    <td className="py-3 pr-3 font-medium text-slate-500">Order ID</td>
                    <td className="py-3 px-3 font-mono font-semibold text-slate-900">{caseData.order_id || '—'}</td>
                    <td className="py-3 px-3 font-mono text-slate-600">
                      {order ? `${order.order_id} (${order.product_name})` : 'Not found'}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {order ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <Check className="h-3.5 w-3.5" /> Match
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                          <X className="h-3.5 w-3.5" /> Missing
                        </span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 font-medium text-slate-500">SKU</td>
                    <td className="py-3 px-3 font-mono text-slate-800">{caseData.sku || '—'}</td>
                    <td className="py-3 px-3 font-mono text-slate-600">{order?.sku || '—'}</td>
                    <td className="py-3 pl-3 text-right">
                      {skuMatch === true ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <Check className="h-3.5 w-3.5" /> Match
                        </span>
                      ) : skuMatch === false ? (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                          <AlertTriangle className="h-3.5 w-3.5" /> Mismatch
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 font-medium text-slate-500">Amount</td>
                    <td className="py-3 px-3 font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(caseData.amount)}
                    </td>
                    <td className="py-3 px-3 text-slate-600 tabular-nums">
                      {order ? formatCurrency(order.amount) : '—'}
                      {policy ? ` · Limit ${formatCurrency(policy.auto_review_amount_limit)}` : ''}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {flags.includes('AMOUNT_ABOVE_LIMIT') ? (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                          <AlertTriangle className="h-3.5 w-3.5" /> Over Limit
                        </span>
                      ) : amountMatch === false ? (
                        <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                          <AlertTriangle className="h-3.5 w-3.5" /> Diff
                        </span>
                      ) : amountMatch === true ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <Check className="h-3.5 w-3.5" /> OK
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 font-medium text-slate-500">Purchase Date</td>
                    <td className="py-3 px-3 font-mono text-slate-800">{caseData.purchase_date || '—'}</td>
                    <td className="py-3 px-3 text-slate-600">
                      {policy ? `${policy.return_window_days}-day window` : '—'}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {flags.includes('OUTSIDE_WINDOW') ? (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                          <AlertTriangle className="h-3.5 w-3.5" /> Expired
                        </span>
                      ) : caseData.purchase_date ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <Check className="h-3.5 w-3.5" /> In Window
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 font-medium text-slate-500">Receipt</td>
                    <td className="py-3 px-3 text-slate-800">
                      {order ? (order.receipt_present ? 'On file' : 'Missing on order') : '—'}
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {policy ? (policy.receipt_required ? 'Required by policy' : 'Optional') : '—'}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      {receiptOk === true ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <Check className="h-3.5 w-3.5" /> Verified
                        </span>
                      ) : receiptOk === false ? (
                        <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                          <AlertTriangle className="h-3.5 w-3.5" /> Missing
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 font-medium text-slate-500">Reason</td>
                    <td className="py-3 px-3 text-slate-800" colSpan={2}>
                      {caseData.reason || '—'}
                    </td>
                    <td className="py-3 pl-3 text-right text-slate-400">Extracted</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {order && (
              <div className="rounded-xl bg-slate-50 p-3.5 flex flex-wrap gap-x-6 gap-y-2 text-xs border border-slate-100">
                <div>
                  <span className="text-slate-400">Customer: </span>
                  <span className="font-semibold text-slate-800">
                    {order.customer_name} ({order.customer_id})
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Payment: </span>
                  <span className="font-semibold text-slate-800">{order.payment_method}</span>
                </div>
                {policy?.notes && (
                  <div className="w-full text-slate-500">
                    <span className="font-semibold text-slate-600">Store Policy:</span> {policy.notes}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Source Request Text */}
          <div className="card-surface p-6 space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-slate-500" />
              <h2 className="text-sm font-bold text-slate-900">Original Request Document</h2>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
              {caseData.raw_text}
            </div>
            <div className="text-xs text-slate-400">{caseData.extraction_notes}</div>
          </div>

          {/* Audit Timeline */}
          <div className="card-surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">Immutable Audit Trail</h2>
              </div>
              <span className="text-xs font-medium text-slate-400">{audit.length} events</span>
            </div>
            {audit.length === 0 ? (
              <p className="text-xs text-slate-400">No audit events recorded.</p>
            ) : (
              <ol className="relative space-y-4 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                {audit.map((ev) => {
                  const meta = AUDIT_ICON_META[ev.action] || AUDIT_ICON_META.STATUS
                  const Icon = meta.icon
                  return (
                    <li key={ev.event_id} className="relative flex gap-3.5 pl-0.5">
                      <div
                        className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${meta.bg} ${meta.text}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">{ev.action}</span>
                            <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
                              {ev.actor_name} · {ev.actor_role}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {formatTimestamp(ev.created_at)}
                          </span>
                        </div>
                        {ev.detail && <p className="mt-1 text-xs text-slate-600">{ev.detail}</p>}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>
        </div>

        {/* Right Column: AI Advisory + Risk Scorecard + Approval Gate */}
        <div className="xl:col-span-5 space-y-6">
          {/* AI Advisory Card */}
          <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/60 p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">AI Advisory Assistant</h2>
                  <p className="text-[11px] text-indigo-700 font-medium">Read-only recommendation</p>
                </div>
              </div>
              <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200">
                Cannot Approve
              </span>
            </div>

            <p className="text-sm leading-relaxed text-slate-700">{caseData.ai_summary}</p>

            <div className="flex items-center justify-between rounded-xl bg-white/90 px-4 py-3 border border-indigo-100">
              <span className="text-xs font-medium text-slate-500">Suggested Next Step</span>
              <span className="text-xs font-bold text-indigo-700">
                {ACTION_LABEL[caseData.ai_suggested_action] || caseData.ai_suggested_action}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 truncate" title={caseData.ai_source}>
              Source: {caseData.ai_source}
            </div>
          </div>

          {/* Human Approval Gate */}
          <div className="card-surface p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-bold text-slate-900">Human Approval Gate</h2>
            </div>

            {caseData.decision ? (
              <div
                className={`rounded-xl p-4 border ${
                  caseData.decision === 'APPROVED'
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-rose-50 border-rose-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  {caseData.decision === 'APPROVED' ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-rose-600" />
                  )}
                  <span className="text-sm font-bold text-slate-900">
                    {caseData.decision === 'APPROVED' ? 'Approved — Refund Path Opened' : 'Rejected — No Refund'}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-700">{caseData.decision_note}</p>
                <p className="mt-2 text-[11px] text-slate-500">
                  Decided by <strong>{caseData.decided_by}</strong> on {formatTimestamp(caseData.decided_at)}
                </p>
              </div>
            ) : canDecide ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Decision Note (required for audit trail)
                  </label>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Document your rationale before approving or rejecting…"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {QUICK_NOTES_APPROVE.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setNote(q)}
                        className="rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-medium text-emerald-700 hover:bg-emerald-100 transition-colors"
                      >
                        + Approve template
                      </button>
                    ))}
                    {QUICK_NOTES_REJECT.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setNote(q)}
                        className="rounded-lg bg-rose-50 px-2 py-1 text-[10px] font-medium text-rose-700 hover:bg-rose-100 transition-colors"
                      >
                        + Reject template
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={!!deciding}
                    onClick={() => handleDecision('APPROVED')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                  >
                    {deciding === 'APPROVED' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={!!deciding}
                    onClick={() => handleDecision('REJECTED')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50 transition-colors"
                  >
                    {deciding === 'REJECTED' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                    Reject
                  </button>
                </div>
              </div>
            ) : caseData.status === 'PENDING_APPROVAL' ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
                <Lock className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                <div className="text-xs text-amber-900 leading-relaxed">
                  <strong>Waiting for Store Manager ({caseData.store_id}).</strong>{' '}
                  Switch to Store Manager to approve or reject this case. Automated AI cannot finalize refunds.
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600">
                No approval gate opened because status is <strong>{caseData.status}</strong>.
              </div>
            )}
          </div>

          {/* Risk Scorecard */}
          <div className="card-surface p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gauge className="h-4 w-4 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900">Explainable Risk Score</h2>
              </div>
              <span className="text-[11px] font-semibold text-slate-500">
                {String(caseData.classification || '').replace(/_/g, ' ')}
              </span>
            </div>

            <div className="flex items-center gap-5">
              <RiskGauge score={caseData.risk_score} size={136} factorCount={riskFactors.length} />
              <div className="space-y-2 flex-1 min-w-0">
                <p className="text-xs text-slate-600 leading-relaxed">{caseData.risk_rationale}</p>
                <div className="flex flex-wrap gap-1.5">
                  {flags.length > 0 ? (
                    flags.map((f) => <FlagChip key={f} flag={f} />)
                  ) : (
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      No exceptions flagged
                    </span>
                  )}
                </div>
              </div>
            </div>

            {riskFactors.length > 0 && (
              <div className="space-y-1.5 pt-3 border-t border-slate-100">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Signal Breakdown
                </div>
                {riskFactors.map((rf, i) => (
                  <div
                    key={`${rf.signal}-${i}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800">{rf.signal}</div>
                      <div className="text-[11px] text-slate-500 truncate">{rf.detail}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        rf.status === 'fail'
                          ? 'bg-rose-100 text-rose-700'
                          : rf.status === 'warn'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      +{rf.delta}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
