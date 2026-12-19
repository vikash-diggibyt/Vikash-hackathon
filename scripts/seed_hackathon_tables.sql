-- Synthetic returns desk tables in the approved hackathon catalog.
-- Prefixed names avoid collisions in the shared default schema.

CREATE TABLE IF NOT EXISTS diggibyte_ai_day_hackathon.default.vk_returns_orders (
  order_id STRING,
  store_id STRING,
  customer_id STRING,
  customer_name STRING,
  sku STRING,
  product_name STRING,
  amount DOUBLE,
  purchase_date DATE,
  receipt_present BOOLEAN,
  payment_method STRING
);

CREATE TABLE IF NOT EXISTS diggibyte_ai_day_hackathon.default.vk_returns_return_policies (
  policy_id STRING,
  store_id STRING,
  return_window_days INT,
  auto_review_amount_limit DOUBLE,
  max_returns_30d INT,
  receipt_required BOOLEAN,
  notes STRING
);

CREATE TABLE IF NOT EXISTS diggibyte_ai_day_hackathon.default.vk_returns_return_requests (
  request_id STRING,
  created_at TIMESTAMP,
  updated_at TIMESTAMP,
  requester_role STRING,
  requester_name STRING,
  store_id STRING,
  raw_text STRING,
  order_id STRING,
  sku STRING,
  amount DOUBLE,
  purchase_date DATE,
  reason STRING,
  customer_id STRING,
  extraction_notes STRING,
  classification STRING,
  priority STRING,
  risk_score INT,
  risk_rationale STRING,
  exception_flags STRING,
  status STRING,
  ai_summary STRING,
  ai_suggested_action STRING,
  ai_source STRING,
  decision STRING,
  decision_note STRING,
  decided_by STRING,
  decided_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS diggibyte_ai_day_hackathon.default.vk_returns_audit_events (
  event_id STRING,
  request_id STRING,
  created_at TIMESTAMP,
  actor_role STRING,
  actor_name STRING,
  action STRING,
  detail STRING
);

INSERT OVERWRITE diggibyte_ai_day_hackathon.default.vk_returns_orders VALUES
  ('ORD-1001', 'S01', 'CUS-01', 'Asha Patel', 'SKU-TEE-01', 'Cotton Tee', 49.00, DATE'2026-12-10', true, 'CARD'),
  ('ORD-1002', 'S01', 'CUS-02', 'Rohan Mehta', 'SKU-JKT-09', 'Winter Jacket', 249.00, DATE'2026-11-01', true, 'CARD'),
  ('ORD-1003', 'S01', 'CUS-03', 'Meera Shah', 'SKU-SHOE-04', 'Running Shoes', 89.00, DATE'2026-12-05', true, 'CARD'),
  ('ORD-1004', 'S02', 'CUS-04', 'Kabir Rao', 'SKU-BAG-02', 'Tote Bag', 35.00, DATE'2026-12-12', false, 'UPI'),
  ('ORD-1005', 'S02', 'CUS-05', 'Nisha Iyer', 'SKU-WATCH-11', 'Analog Watch', 129.00, DATE'2026-12-08', true, 'CARD'),
  ('ORD-1006', 'S01', 'CUS-03', 'Meera Shah', 'SKU-TEE-01', 'Cotton Tee', 49.00, DATE'2026-12-01', true, 'CARD'),
  ('ORD-1007', 'S01', 'CUS-03', 'Meera Shah', 'SKU-HAT-07', 'Wool Hat', 29.00, DATE'2026-11-28', true, 'CARD');

INSERT OVERWRITE diggibyte_ai_day_hackathon.default.vk_returns_return_policies VALUES
  ('POL-S01', 'S01', 30, 150.00, 2, true, 'Standard apparel returns within 30 days. Amounts above 150 need manager review.'),
  ('POL-S02', 'S02', 14, 100.00, 2, true, 'Express store returns within 14 days. Amounts above 100 need manager review.');

INSERT OVERWRITE diggibyte_ai_day_hackathon.default.vk_returns_return_requests VALUES
  ('RET-0901', TIMESTAMP'2026-12-16 09:00:00', TIMESTAMP'2026-12-16 15:10:00', 'customer_service', 'Priya Nair', 'S01', 'Seeded completed return', 'ORD-1006', 'SKU-TEE-01', 49.00, DATE'2026-12-01', 'Size issue', 'CUS-03', 'Seeded historical case', 'STANDARD_RETURN', 'P3', 22, 'Low risk historical case', '', 'COMPLETED', 'Standard return completed after manager confirmation.', 'CONFIRM_STANDARD_RETURN', 'seed', 'APPROVED', 'Within policy', 'store_manager', TIMESTAMP'2026-12-16 15:10:00'),
  ('RET-0902', TIMESTAMP'2026-12-17 10:00:00', TIMESTAMP'2026-12-17 18:40:00', 'store_associate', 'Arjun Das', 'S01', 'Seeded rejected return', 'ORD-1007', 'SKU-HAT-07', 29.00, DATE'2026-11-28', 'Changed mind', 'CUS-03', 'Seeded historical case', 'EXCEPTION_RETURN', 'P2', 61, 'Outside preferred handling window and repeat returner', 'OUTSIDE_WINDOW,REPEAT_RETURNER', 'REJECTED', 'Exception return rejected.', 'ROUTE_TO_MANAGER', 'seed', 'REJECTED', 'Outside policy window', 'store_manager', TIMESTAMP'2026-12-17 18:40:00'),
  ('RET-0903', TIMESTAMP'2026-12-18 11:20:00', TIMESTAMP'2026-12-18 11:25:00', 'customer_service', 'Priya Nair', 'S02', 'Seeded pending approval', 'ORD-1005', 'SKU-WATCH-11', 129.00, DATE'2026-12-08', 'Defective clasp', 'CUS-05', 'Seeded pending case', 'EXCEPTION_RETURN', 'P1', 74, 'Amount exceeds store auto-review limit', 'AMOUNT_ABOVE_LIMIT', 'PENDING_APPROVAL', 'Needs manager review because amount exceeds policy limit.', 'ROUTE_TO_MANAGER', 'seed', NULL, NULL, NULL, NULL);

INSERT OVERWRITE diggibyte_ai_day_hackathon.default.vk_returns_audit_events VALUES
  ('AUD-0901', 'RET-0901', TIMESTAMP'2026-12-16 09:00:00', 'customer_service', 'Priya Nair', 'SUBMIT', 'Seeded request submitted'),
  ('AUD-0902', 'RET-0901', TIMESTAMP'2026-12-16 09:01:00', 'system', 'workflow', 'CLASSIFY', 'STANDARD_RETURN P3 risk 22'),
  ('AUD-0903', 'RET-0901', TIMESTAMP'2026-12-16 15:10:00', 'store_manager', 'store_manager', 'APPROVED', 'Within policy'),
  ('AUD-0904', 'RET-0902', TIMESTAMP'2026-12-17 10:00:00', 'store_associate', 'Arjun Das', 'SUBMIT', 'Seeded request submitted'),
  ('AUD-0905', 'RET-0902', TIMESTAMP'2026-12-17 18:40:00', 'store_manager', 'store_manager', 'REJECTED', 'Outside policy window'),
  ('AUD-0906', 'RET-0903', TIMESTAMP'2026-12-18 11:20:00', 'customer_service', 'Priya Nair', 'SUBMIT', 'Seeded request submitted'),
  ('AUD-0907', 'RET-0903', TIMESTAMP'2026-12-18 11:25:00', 'system', 'workflow', 'CLASSIFY', 'EXCEPTION_RETURN P1 risk 74');
