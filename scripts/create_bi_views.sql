-- Power BI & Lakeview BI Gold SQL Views for ReturnFlow
-- Target catalog/schema: diggibyte_ai_day_hackathon.default
-- Prefix: vk_returns_vw_ (avoids collisions in shared default schema)

-- 1. Main flattened case-level fact view (enriched with ERP order & store policy)
CREATE OR REPLACE VIEW diggibyte_ai_day_hackathon.default.vk_returns_vw_cases_bi AS
SELECT
  r.request_id,
  r.created_at,
  CAST(r.created_at AS DATE) AS created_date,
  r.updated_at,
  r.decided_at,
  r.requester_role,
  r.requester_name,
  r.store_id,
  r.order_id,
  COALESCE(o.product_name, r.sku, 'Unmatched') AS product_name,
  COALESCE(r.sku, o.sku) AS sku,
  r.customer_id,
  o.customer_name,
  o.payment_method,
  o.receipt_present,
  r.amount AS requested_amount,
  o.amount AS order_amount,
  r.purchase_date,
  r.reason,
  p.return_window_days,
  p.auto_review_amount_limit,
  p.max_returns_30d,
  p.receipt_required,
  CASE
    WHEN r.purchase_date IS NOT NULL
    THEN DATEDIFF(CAST(r.created_at AS DATE), r.purchase_date)
    ELSE NULL
  END AS days_since_purchase,
  r.classification,
  r.priority,
  r.risk_score,
  CASE
    WHEN COALESCE(r.risk_score, 0) = 0 THEN 'Out of Scope'
    WHEN r.risk_score >= 70 THEN 'High Risk'
    WHEN r.risk_score >= 35 THEN 'Elevated Risk'
    ELSE 'Low Risk'
  END AS risk_band,
  r.risk_rationale,
  r.exception_flags,
  CASE
    WHEN r.exception_flags IS NOT NULL AND TRIM(r.exception_flags) <> '' THEN 1
    ELSE 0
  END AS is_exception,
  CASE
    WHEN r.status IN ('PENDING_APPROVAL', 'NEEDS_INFO') THEN 1
    ELSE 0
  END AS is_open_bottleneck,
  CASE
    WHEN r.status = 'PENDING_APPROVAL' THEN 1
    ELSE 0
  END AS is_pending_approval,
  CASE
    WHEN r.status = 'COMPLETED' THEN 1
    ELSE 0
  END AS is_completed,
  CASE
    WHEN r.status = 'REJECTED' THEN 1
    ELSE 0
  END AS is_rejected,
  CASE
    WHEN r.status = 'NEEDS_INFO' THEN 1
    ELSE 0
  END AS is_needs_info,
  CASE
    WHEN r.status = 'UNSUPPORTED' THEN 1
    ELSE 0
  END AS is_unsupported,
  r.status,
  r.ai_suggested_action,
  r.ai_source,
  r.ai_summary,
  r.decision,
  r.decision_note,
  r.decided_by,
  CASE
    WHEN r.status IN ('COMPLETED', 'REJECTED')
     AND r.created_at IS NOT NULL
     AND COALESCE(r.decided_at, r.updated_at) IS NOT NULL
    THEN ROUND(
      GREATEST(
        (UNIX_TIMESTAMP(COALESCE(r.decided_at, r.updated_at)) - UNIX_TIMESTAMP(r.created_at)) / 3600.0,
        0.0
      ),
      2
    )
    ELSE NULL
  END AS turnaround_hours,
  ROUND(8.0 / 60.0, 4) AS est_hours_saved
FROM diggibyte_ai_day_hackathon.default.vk_returns_return_requests r
LEFT JOIN diggibyte_ai_day_hackathon.default.vk_returns_orders o
  ON r.order_id = o.order_id
LEFT JOIN diggibyte_ai_day_hackathon.default.vk_returns_return_policies p
  ON r.store_id = p.store_id;

-- 2. Exploded exception-flags view for native Power BI driver slicing
CREATE OR REPLACE VIEW diggibyte_ai_day_hackathon.default.vk_returns_vw_exception_flags_bi AS
SELECT
  r.request_id,
  CAST(r.created_at AS DATE) AS created_date,
  r.store_id,
  r.priority,
  r.status,
  r.classification,
  r.risk_score,
  TRIM(flag) AS exception_flag,
  INITCAP(REPLACE(TRIM(flag), '_', ' ')) AS exception_flag_label
FROM diggibyte_ai_day_hackathon.default.vk_returns_return_requests r
LATERAL VIEW EXPLODE(SPLIT(COALESCE(r.exception_flags, ''), ',')) f AS flag
WHERE TRIM(flag) <> '';

-- 3. Daily KPI summary view
CREATE OR REPLACE VIEW diggibyte_ai_day_hackathon.default.vk_returns_vw_daily_kpi_bi AS
SELECT
  created_date,
  store_id,
  COUNT(*) AS total_cases,
  SUM(is_pending_approval) AS pending_approval_cases,
  SUM(is_completed) AS completed_cases,
  SUM(is_rejected) AS rejected_cases,
  SUM(is_needs_info) AS needs_info_cases,
  SUM(is_unsupported) AS unsupported_cases,
  SUM(is_exception) AS exception_cases,
  ROUND(AVG(risk_score), 1) AS avg_risk_score,
  ROUND(AVG(turnaround_hours), 2) AS avg_turnaround_hours,
  ROUND(SUM(est_hours_saved), 2) AS est_hours_saved
FROM diggibyte_ai_day_hackathon.default.vk_returns_vw_cases_bi
GROUP BY created_date, store_id;

-- 4. Enriched audit trail view
CREATE OR REPLACE VIEW diggibyte_ai_day_hackathon.default.vk_returns_vw_audit_bi AS
SELECT
  a.event_id,
  a.request_id,
  a.created_at,
  CAST(a.created_at AS DATE) AS event_date,
  a.actor_role,
  a.actor_name,
  a.action,
  a.detail,
  r.store_id,
  r.status AS current_case_status,
  r.priority AS case_priority,
  r.classification AS case_classification
FROM diggibyte_ai_day_hackathon.default.vk_returns_audit_events a
LEFT JOIN diggibyte_ai_day_hackathon.default.vk_returns_return_requests r
  ON a.request_id = r.request_id;
