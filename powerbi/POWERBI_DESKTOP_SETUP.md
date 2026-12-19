# Power BI Desktop Setup Guide — ReturnFlow

> **Note for macOS:** Power BI Desktop runs natively on **Windows** (use a Windows laptop, Windows VM/Parallels, or **Power BI Service** in the browser with the Databricks connector). All Databricks Unity Catalog views below are already live and ready to connect.

---

## 1. Live Databricks Connection Details

| Field | Value |
| --- | --- |
| **Connector** | `Databricks` (built-in in Power BI Desktop) |
| **Server Hostname** | `diggibyte.databricks.com` |
| **HTTP Path** | `/sql/1.0/warehouses/7b84511dd66fde28?o=7474644116043573` |
| **SQL Warehouse** | `vikash_kumar` (`7b84511dd66fde28`, Serverless 2X-Small) |
| **Catalog** | `diggibyte_ai_day_hackathon` |
| **Schema** | `default` |
| **Data Connectivity Mode** | `Import` (fastest for demo) or `DirectQuery` (live refresh) |
| **Authentication** | **Personal Access Token** (generate in Databricks → Settings → Developer → Access tokens) |

---

## 2. Views Ready in Unity Catalog

Created by [scripts/create_bi_views.sql](../scripts/create_bi_views.sql):

| View Name | Power BI Table Name | Purpose |
| --- | --- | --- |
| `vk_returns_vw_cases_bi` | `Cases_BI` | Main flattened fact table (orders + policies + risk band + turnaround + flags) |
| `vk_returns_vw_exception_flags_bi` | `Exception_Flags_BI` | Exploded 1-row-per-flag table for native driver bar charts |
| `vk_returns_vw_daily_kpi_bi` | `Daily_KPI_BI` | Pre-aggregated daily trend metrics by store |
| `vk_returns_vw_audit_bi` | `Audit_BI` | Compliance audit trail enriched with store and current status |

Optional raw reference tables: `vk_returns_orders`, `vk_returns_return_policies`.

---

## 3. Connect Power BI Desktop (2 Minutes)

1. Open **Power BI Desktop** → **Get Data** → search **Databricks** → **Connect**.
2. Paste:
   - **Server Hostname:** `diggibyte.databricks.com`
   - **HTTP Path:** `/sql/1.0/warehouses/7b84511dd66fde28?o=7474644116043573`
3. Select **Import** (or **DirectQuery** for live hackathon updates) → **OK**.
4. Authenticate using **Personal Access Token** (or paste your **Power Query M** script from [load_returns_desk.pq](load_returns_desk.pq)).
5. In the Navigator, expand `diggibyte_ai_day_hackathon` → `default` and check:
   - `vk_returns_vw_cases_bi` (rename to `Cases_BI`)
   - `vk_returns_vw_exception_flags_bi` (rename to `Exception_Flags_BI`)
   - `vk_returns_vw_daily_kpi_bi` (rename to `Daily_KPI_BI`)
   - `vk_returns_vw_audit_bi` (rename to `Audit_BI`)
6. Click **Load**.

---

## 4. Data Model Relationships (Model View)

Create **two** clean one-to-many relationships:

- `Cases_BI[request_id]` (**1**) → `Exception_Flags_BI[request_id]` (**\***), cross-filter: Single
- `Cases_BI[request_id]` (**1**) → `Audit_BI[request_id]` (**\***), cross-filter: Single

---

## 5. Add DAX Measures

Open [measures.dax](measures.dax) and paste the measures into `Cases_BI` (**Modeling → New measure**):

- Key KPIs: `Total Cases`, `Pending Approval`, `Exception Rate %`, `Avg Turnaround (Hrs)`, `Active Bottleneck`, `Est Hours Saved`
- Financial: `Total Requested Refund $`, `Approved Refund $`, `Approval Rate %`
- Risk & SLA: `Avg Risk Score`, `SLA Within 24h %`

Format percentages as `0.0%` and dollar measures as `$#,0.00`.

---

## 6. Recommended 2-Page Showcase Layout

### Page 1 — Executive Operations Overview
- **Top Slicers:** `store_id` (Tile), `priority` (Tile), `status` (Dropdown), `created_date` (Between)
- **Top KPI Row (5 Cards):** `Total Cases`, `Pending Approval`, `Exception Rate %`, `Avg Turnaround (Hrs)`, `Active Bottleneck`
- **Middle Left (Clustered Column Chart):** Axis = `Cases_BI[status]`, Values = `[Total Cases]` (color-code: Amber Pending, Emerald Completed, Rose Rejected, Sky Needs Info, Slate Unsupported)
- **Middle Right (Donut Chart):** Legend = `Cases_BI[classification]`, Values = `[Total Cases]`
- **Bottom Left (Clustered Bar Chart):** Axis = `Exception_Flags_BI[exception_flag_label]`, Values = `[Flag Count]`
- **Bottom Right (Clustered Column Chart):** Axis = `Cases_BI[store_id]`, Legend = `Cases_BI[risk_band]`, Values = `[Total Cases]`

### Page 2 — Case Evidence & Audit Trail
- **Top KPI Strip:** `Approved Refund $`, `Approval Rate %`, `Avg Risk Score`, `Audit Event Count`, `Est Hours Saved`
- **Upper Table (Case Details):** `request_id`, `store_id`, `order_id`, `product_name`, `requested_amount`, `days_since_purchase`, `risk_score`, `status`, `ai_suggested_action`, `decided_by`
- **Lower Table (Audit Events):** `created_at`, `request_id`, `action`, `actor_name`, `actor_role`, `detail`
- Enable **Cross-Filtering** so clicking any case filters its exact audit history below!
