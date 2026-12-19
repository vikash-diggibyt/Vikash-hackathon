import React, { useEffect, useState, useRef } from 'react'
import {
  FileText,
  Upload,
  Sliders,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Lock,
  Loader2,
  Database,
  ShieldAlert,
  Send,
} from 'lucide-react'
import { api } from '../api'
import { StatusPill, PriorityBadge, FlagChip, RiskGauge } from '../components/Badges'
import { formatCurrency, ACTION_LABEL } from '../utils'

const REQUIRED_FIELDS = [
  { key: 'order_id', label: 'Order ID' },
  { key: 'sku', label: 'SKU' },
  { key: 'amount', label: 'Refund Amount' },
  { key: 'purchase_date', label: 'Purchase Date' },
  { key: 'reason', label: 'Return Reason' },
]

export function SubmitPage({ role, roleMeta, meta, orders, initialText, onClearInitialText, onCaseCreated, notify }) {
  const [mode, setMode] = useState('text') // 'text' | 'upload' | 'builder'
  const [rawText, setRawText] = useState(initialText || '')
  const [uploadedFile, setUploadedFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [createdCase, setCreatedCase] = useState(null)
  const [dragActive, setDragActive] = useState(false)
  const fileRef = useRef(null)

  // Structured builder state
  const [builderOrderId, setBuilderOrderId] = useState('')
  const [builderReason, setBuilderReason] = useState('Size too small')
  const [builderReceipt, setBuilderReceipt] = useState('Receipt attached.')
  const [builderAmount, setBuilderAmount] = useState('')
  const [builderSku, setBuilderSku] = useState('')

  useEffect(() => {
    if (initialText) {
      setRawText(initialText)
      setMode('text')
      onClearInitialText?.()
    }
  }, [initialText, onClearInitialText])

  useEffect(() => {
    if (!builderOrderId && orders?.length) {
      const o = orders[0]
      setBuilderOrderId(o.order_id)
      setBuilderAmount(String(o.amount ?? ''))
      setBuilderSku(o.sku || '')
    }
  }, [orders, builderOrderId])

  useEffect(() => {
    if (mode !== 'builder' || !builderOrderId) return
    const o = orders?.find((item) => item.order_id === builderOrderId)
    if (!o) return
    const txt = `Please process a return for order ${o.order_id}. SKU ${builderSku || o.sku}, amount ${builderAmount || o.amount}, purchased on ${o.purchase_date}. Reason: ${builderReason || 'size issue'}. ${builderReceipt}`
    setRawText(txt)
  }, [mode, builderOrderId, builderReason, builderReceipt, builderAmount, builderSku, orders])

  useEffect(() => {
    if (!rawText.trim()) {
      setPreview(null)
      return
    }
    const timer = setTimeout(async () => {
      setPreviewLoading(true)
      try {
        const data = await api.previewExtract(rawText)
        setPreview(data)
      } catch {
        // silent preview error
      } finally {
        setPreviewLoading(false)
      }
    }, 280)
    return () => clearTimeout(timer)
  }, [rawText])

  if (roleMeta && !roleMeta.can_submit) {
    return (
      <div className="animate-fade-in max-w-2xl mx-auto py-16">
        <div className="card-surface p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <Lock className="h-7 w-7" />
          </div>
          <h2 className="mt-5 text-xl font-bold text-slate-900">Submission restricted for {roleMeta.label}</h2>
          <p className="mt-2 text-sm text-slate-500">
            Separation of duties prevents approvers and operations analysts from opening new return cases. Switch to{' '}
            <strong className="text-slate-700">Customer Service</strong> or{' '}
            <strong className="text-slate-700">Store Associate</strong> in the sidebar to submit a request.
          </p>
        </div>
      </div>
    )
  }

  async function handleFile(file) {
    if (!file) return
    try {
      const data = await api.uploadDocument(file)
      setUploadedFile(data.filename)
      setRawText(data.raw_text || '')
      setPreview({
        extracted: data.extracted,
        order: data.order,
        policy: data.policy,
        preview_score: data.preview_score,
        prior_return_count: data.prior_return_count,
      })
      notify('success', `Extracted text from ${data.filename}`)
    } catch (err) {
      notify('error', err.message)
    }
  }

  async function handleSubmit(e) {
    e?.preventDefault()
    if (!rawText.trim()) {
      notify('error', 'Enter or upload a return request before submitting.')
      return
    }
    setSubmitting(true)
    setCreatedCase(null)
    try {
      const result = await api.submitCase(role, rawText.trim())
      setCreatedCase(result)
      notify('success', `Case ${result.request_id} created (${result.status})`)
      onCaseCreated?.(result, false)
    } catch (err) {
      notify('error', err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const extracted = preview?.extracted
  const scored = preview?.preview_score
  const matchedOrder = preview?.order
  const matchedPolicy = preview?.policy

  return (
    <div className="animate-fade-in space-y-6">
      {/* Page Title */}
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Return Intake Workbench</h1>
          <p className="mt-1 text-sm text-slate-500">
            Paste an email/invoice, upload a document, or compose a structured request. Facts are extracted and validated live before opening a case.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-soft">
          {[
            { id: 'text', label: 'Free Text', icon: FileText },
            { id: 'upload', label: 'Upload Doc', icon: Upload },
            { id: 'builder', label: 'Guided Form', icon: Sliders },
          ].map((tab) => {
            const Icon = tab.icon
            const active = mode === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  active ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Created Case Success Banner */}
      {createdCase && (
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-indigo-50/40 p-5 shadow-soft animate-fade-in">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span className="text-sm font-bold text-slate-900">Case {createdCase.request_id} opened</span>
                <StatusPill status={createdCase.status} />
                <PriorityBadge priority={createdCase.priority} />
                <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                  Risk {createdCase.risk_score}
                </span>
              </div>
              <p className="text-sm text-slate-600">{createdCase.ai_summary}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>
                  Suggested next step:{' '}
                  <strong className="text-indigo-700">
                    {ACTION_LABEL[createdCase.ai_suggested_action] || createdCase.ai_suggested_action}
                  </strong>
                </span>
                <span>·</span>
                <span>AI source: {createdCase.ai_source}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onCaseCreated?.(createdCase, true)}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
            >
              Inspect Case & Audit
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Split Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Composer */}
        <form onSubmit={handleSubmit} className="xl:col-span-7 space-y-5">
          <div className="card-surface p-6 space-y-5">
            {/* Quick Sample Scenarios */}
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                Quick Test Scenarios
              </div>
              <div className="flex flex-wrap gap-2">
                {(meta?.samples || []).map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      setMode('text')
                      setRawText(s.text)
                      setUploadedFile(null)
                      setCreatedCase(null)
                    }}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 transition-all"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'upload' && (
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragActive(true)
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragActive(false)
                  handleFile(e.dataTransfer.files?.[0])
                }}
                onClick={() => fileRef.current?.click()}
                className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
                  dragActive
                    ? 'border-indigo-500 bg-indigo-50/70'
                    : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/30'
                }`}
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".txt,.eml,.md,.csv,.json,.log"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm text-indigo-600">
                  <Upload className="h-6 w-6" />
                </div>
                <div className="mt-3 text-sm font-semibold text-slate-900">
                  {uploadedFile ? `Loaded: ${uploadedFile}` : 'Drop an invoice, email, or return note here'}
                </div>
                <p className="mt-1 text-xs text-slate-500">Supports .txt, .eml, .md, .csv, .json up to 512 KB</p>
              </div>
            )}

            {mode === 'builder' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-slate-50/80 p-4 border border-slate-200/80">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Reference Order</label>
                  <select
                    value={builderOrderId}
                    onChange={(e) => {
                      const id = e.target.value
                      setBuilderOrderId(id)
                      const o = orders?.find((x) => x.order_id === id)
                      if (o) {
                        setBuilderAmount(String(o.amount ?? ''))
                        setBuilderSku(o.sku || '')
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {(orders || []).map((o) => (
                      <option key={o.order_id} value={o.order_id}>
                        {o.order_id} · {o.product_name} ({formatCurrency(o.amount)}) · {o.store_id}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Requested SKU</label>
                  <input
                    value={builderSku}
                    onChange={(e) => setBuilderSku(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    placeholder="SKU-TEE-01"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Requested Refund Amount</label>
                  <input
                    value={builderAmount}
                    onChange={(e) => setBuilderAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    placeholder="49.00"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Receipt Status</label>
                  <select
                    value={builderReceipt}
                    onChange={(e) => setBuilderReceipt(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="Receipt attached.">Receipt attached</option>
                    <option value="No receipt available.">No receipt available</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Return Reason</label>
                  <input
                    value={builderReason}
                    onChange={(e) => setBuilderReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    placeholder="e.g. size too small, damaged strap, changed mind"
                  />
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Request / Email / Invoice Text
                </label>
                {rawText && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawText('')
                      setUploadedFile(null)
                      setPreview(null)
                    }}
                    className="text-xs font-medium text-slate-400 hover:text-rose-600 transition-colors"
                  >
                    Clear
                  </button>
                )}
              </div>
              <textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={7}
                placeholder="Example: Please process a return for order ORD-1001. SKU SKU-TEE-01, amount 49.00, purchased on 2026-12-10. Reason: size too small. Receipt attached."
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldAlert className="h-4 w-4 text-indigo-500 shrink-0" />
                <span>AI recommends only. Every valid return requires manager approval.</span>
              </div>
              <button
                type="submit"
                disabled={submitting || !rawText.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing & Calling AI…
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Validate & Open Case
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Right: Live Intelligence Preview */}
        <div className="xl:col-span-5 space-y-5">
          <div className="card-surface p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Live Pre-Check</h2>
                  <p className="text-[11px] text-slate-500">Deterministic extraction & ERP lookup</p>
                </div>
              </div>
              {previewLoading && <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />}
            </div>

            {!preview ? (
              <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-8 text-center">
                <p className="text-sm font-medium text-slate-500">Start typing or pick a scenario</p>
                <p className="mt-1 text-xs text-slate-400">
                  We will extract order details, match ERP records, and project risk in real time.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Score & Status Projection */}
                <div className="flex items-center gap-4 rounded-xl bg-slate-50/90 p-4 border border-slate-200/70">
                  <RiskGauge score={scored?.risk_score ?? 0} size={116} factorCount={scored?.exception_flags?.length ?? 0} />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusPill status={scored?.status} />
                      <PriorityBadge priority={scored?.priority} />
                    </div>
                    <div className="text-xs font-semibold text-slate-700">
                      Intent:{' '}
                      <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] ring-1 ring-slate-200">
                        {extracted?.intent}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed line-clamp-3">
                      {scored?.risk_rationale}
                    </p>
                  </div>
                </div>

                {/* Required Fields Checklist */}
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Extracted Fields Checklist
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {REQUIRED_FIELDS.map((f) => {
                      const val = extracted?.[f.key]
                      const present = val !== null && val !== undefined && val !== ''
                      return (
                        <div
                          key={f.key}
                          className={`flex items-center justify-between rounded-lg px-3 py-2 text-xs border ${
                            present
                              ? 'bg-emerald-50/60 border-emerald-200/70 text-emerald-900'
                              : 'bg-amber-50/60 border-amber-200/70 text-amber-900'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-medium">
                            {present ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                            )}
                            {f.label}
                          </span>
                          <span className="font-mono text-[11px] truncate max-w-[180px]">
                            {present ? (f.key === 'amount' ? formatCurrency(val) : String(val)) : 'Missing'}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Exception Flags Preview */}
                {scored?.exception_flags?.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                      Projected Flags
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {scored.exception_flags.map((flag) => (
                        <FlagChip key={flag} flag={flag} />
                      ))}
                    </div>
                  </div>
                )}

                {/* Matched ERP Order */}
                <div className="rounded-xl border border-slate-200 p-3.5 bg-white">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-2">
                    <Database className="h-3.5 w-3.5 text-indigo-500" />
                    ERP Order Match
                  </div>
                  {matchedOrder ? (
                    <div className="grid grid-cols-2 gap-y-1.5 text-xs">
                      <span className="text-slate-400">Product</span>
                      <span className="font-medium text-slate-800 text-right">{matchedOrder.product_name}</span>
                      <span className="text-slate-400">Customer</span>
                      <span className="font-medium text-slate-800 text-right">{matchedOrder.customer_name}</span>
                      <span className="text-slate-400">Store / Window</span>
                      <span className="font-medium text-slate-800 text-right">
                        {matchedOrder.store_id} · {matchedPolicy?.return_window_days ?? '—'}d
                      </span>
                      <span className="text-slate-400">Receipt on File</span>
                      <span className="font-medium text-right">
                        {matchedOrder.receipt_present ? (
                          <span className="text-emerald-600">Yes</span>
                        ) : (
                          <span className="text-rose-600">No</span>
                        )}
                      </span>
                      <span className="text-slate-400">Prior Returns (30d)</span>
                      <span className="font-medium text-slate-800 text-right tabular-nums">
                        {preview.prior_return_count} / {matchedPolicy?.max_returns_30d ?? 2}
                      </span>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400">
                      {extracted?.order_id
                        ? `Order ${extracted.order_id} not found in reference ERP.`
                        : 'Provide a valid order ID (e.g. ORD-1001) to retrieve context.'}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
