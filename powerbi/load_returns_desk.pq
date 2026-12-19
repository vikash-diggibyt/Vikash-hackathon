// Power Query (M) — Load ReturnFlow BI Views from Databricks Unity Catalog
// How to use in Power BI Desktop:
//   Home -> Get Data -> Blank Query -> Advanced Editor -> paste this query (create one query per view below)
//
// Connection settings (already filled for your workspace):
//   Server Hostname : diggibyte.databricks.com
//   HTTP Path       : /sql/1.0/warehouses/7b84511dd66fde28?o=7474644116043573
//   Catalog         : diggibyte_ai_day_hackathon
//   Schema          : default
//
// Auth: Choose "Azure Active Directory" / "Sign in" or "Personal Access Token" when prompted.

// --- Query 1: Cases_BI (Main Fact Table) ---
let
    Source = Databricks.Catalogs(
        "diggibyte.databricks.com",
        "/sql/1.0/warehouses/7b84511dd66fde28?o=7474644116043573",
        [Catalog="diggibyte_ai_day_hackathon", Database="default", EnableAutomaticProxyDiscovery=null]
    ),
    Catalog = Source{[Name="diggibyte_ai_day_hackathon",Kind="Database"]}[Data],
    Schema = Catalog{[Name="default",Kind="Schema"]}[Data],
    Table = Schema{[Name="vk_returns_vw_cases_bi",Kind="View"]}[Data]
in
    Table

// --- Query 2: Exception_Flags_BI (Driver Slicing) ---
// Create a second Blank Query named "Exception_Flags_BI" and swap the final line to:
//   Table = Schema{[Name="vk_returns_vw_exception_flags_bi",Kind="View"]}[Data]

// --- Query 3: Daily_KPI_BI (Pre-aggregated Trends) ---
// Create a third Blank Query named "Daily_KPI_BI" and swap the final line to:
//   Table = Schema{[Name="vk_returns_vw_daily_kpi_bi",Kind="View"]}[Data]

// --- Query 4: Audit_BI (Compliance Events) ---
// Create a fourth Blank Query named "Audit_BI" and swap the final line to:
//   Table = Schema{[Name="vk_returns_vw_audit_bi",Kind="View"]}[Data]

// --- Optional Reference Tables ---
//   Orders   : vk_returns_orders
//   Policies : vk_returns_return_policies
