from __future__ import annotations

import json
from pathlib import Path

WAREHOUSE_ID = "7b84511dd66fde28"
PARENT_PATH = "/Workspace/Users/vikash.kumar@diggibyte.com"
DISPLAY_NAME = "ReturnFlow - Operations BI"

CATALOG = "diggibyte_ai_day_hackathon"
SCHEMA = "default"


def build_dashboard_spec() -> dict:
    return {
        "datasets": [
            {
                "name": "ds_cases",
                "displayName": "Cases BI",
                "queryLines": [
                    f"SELECT * FROM {CATALOG}.{SCHEMA}.vk_returns_vw_cases_bi"
                ],
            },
            {
                "name": "ds_flags",
                "displayName": "Exception Flags BI",
                "queryLines": [
                    f"SELECT * FROM {CATALOG}.{SCHEMA}.vk_returns_vw_exception_flags_bi"
                ],
            },
            {
                "name": "ds_daily",
                "displayName": "Daily KPI BI",
                "queryLines": [
                    f"SELECT * FROM {CATALOG}.{SCHEMA}.vk_returns_vw_daily_kpi_bi ORDER BY created_date"
                ],
            },
            {
                "name": "ds_audit",
                "displayName": "Audit Trail BI",
                "queryLines": [
                    f"SELECT * FROM {CATALOG}.{SCHEMA}.vk_returns_vw_audit_bi ORDER BY created_at DESC"
                ],
            },
            {
                "name": "ds_kpis",
                "displayName": "Executive KPI Summary",
                "queryLines": [
                    f"""SELECT
  COUNT(*) AS total_cases,
  SUM(is_pending_approval) AS pending_approval,
  SUM(is_completed) AS completed_cases,
  SUM(is_rejected) AS rejected_cases,
  SUM(is_exception) AS exception_cases,
  ROUND(CASE WHEN COUNT(*) > 0 THEN 100.0 * SUM(is_exception) / COUNT(*) ELSE 0 END, 1) AS exception_rate_pct,
  ROUND(COALESCE(AVG(turnaround_hours), 0), 2) AS avg_turnaround_hours,
  ROUND(COALESCE(AVG(risk_score), 0), 1) AS avg_risk_score,
  ROUND(COALESCE(SUM(CASE WHEN status = 'COMPLETED' THEN requested_amount ELSE 0 END), 0), 2) AS approved_refund_usd,
  ROUND(COALESCE(SUM(est_hours_saved), 0), 1) AS est_hours_saved
FROM {CATALOG}.{SCHEMA}.vk_returns_vw_cases_bi"""
                ],
            },
            {
                "name": "ds_audit_count",
                "displayName": "Audit Count",
                "queryLines": [
                    f"SELECT COUNT(*) AS audit_events FROM {CATALOG}.{SCHEMA}.vk_returns_vw_audit_bi"
                ],
            },
        ],
        "pages": [
            {
                "name": "overview",
                "displayName": "Operations Overview",
                "pageType": "PAGE_TYPE_CANVAS",
                "layout": [
                    # Header markdown
                    {
                        "widget": {
                            "name": "header_overview",
                            "multilineTextboxSpec": {
                                "lines": [
                                    "## ReturnFlow — Retail Returns Operations BI",
                                    "Live analytics from Unity Catalog (`diggibyte_ai_day_hackathon.default.vk_returns_vw_*`). Use filters below to slice stores, priorities, and statuses."
                                ]
                            },
                        },
                        "position": {"x": 0, "y": 0, "width": 6, "height": 2},
                    },
                    # KPI row (6-column Lakeview grid)
                    {
                        "widget": {
                            "name": "kpi_total_cases",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [
                                            {"name": "count(request_id)", "expression": "COUNT(`request_id`)"}
                                        ],
                                        "disaggregated": False,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "counter",
                                "encodings": {
                                    "value": {"fieldName": "count(request_id)", "displayName": "Total Cases"}
                                },
                                "frame": {"showTitle": True, "title": "Total Cases"},
                            },
                        },
                        "position": {"x": 0, "y": 2, "width": 1, "height": 2},
                    },
                    {
                        "widget": {
                            "name": "kpi_pending",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [
                                            {"name": "sum(is_pending_approval)", "expression": "SUM(`is_pending_approval`)"}
                                        ],
                                        "disaggregated": False,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "counter",
                                "encodings": {
                                    "value": {"fieldName": "sum(is_pending_approval)", "displayName": "Pending Approval"}
                                },
                                "frame": {"showTitle": True, "title": "Pending Approval"},
                            },
                        },
                        "position": {"x": 1, "y": 2, "width": 1, "height": 2},
                    },
                    {
                        "widget": {
                            "name": "kpi_exception_rate",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_kpis",
                                        "fields": [
                                            {"name": "exception_rate_pct", "expression": "`exception_rate_pct`"}
                                        ],
                                        "disaggregated": True,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "counter",
                                "encodings": {
                                    "value": {"fieldName": "exception_rate_pct", "displayName": "Exception Rate %"}
                                },
                                "frame": {"showTitle": True, "title": "Exception Rate %"},
                            },
                        },
                        "position": {"x": 2, "y": 2, "width": 1, "height": 2},
                    },
                    {
                        "widget": {
                            "name": "kpi_avg_tat",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [
                                            {"name": "avg(turnaround_hours)", "expression": "AVG(`turnaround_hours`)"}
                                        ],
                                        "disaggregated": False,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "counter",
                                "encodings": {
                                    "value": {"fieldName": "avg(turnaround_hours)", "displayName": "Avg Turnaround (hrs)"}
                                },
                                "frame": {"showTitle": True, "title": "Avg Turnaround (hrs)"},
                            },
                        },
                        "position": {"x": 3, "y": 2, "width": 1, "height": 2},
                    },
                    {
                        "widget": {
                            "name": "kpi_avg_risk",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [
                                            {"name": "avg(risk_score)", "expression": "AVG(`risk_score`)"}
                                        ],
                                        "disaggregated": False,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "counter",
                                "encodings": {
                                    "value": {"fieldName": "avg(risk_score)", "displayName": "Avg Risk Score"}
                                },
                                "frame": {"showTitle": True, "title": "Avg Risk Score"},
                            },
                        },
                        "position": {"x": 4, "y": 2, "width": 1, "height": 2},
                    },
                    {
                        "widget": {
                            "name": "kpi_hours_saved",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [
                                            {"name": "sum(est_hours_saved)", "expression": "SUM(`est_hours_saved`)"}
                                        ],
                                        "disaggregated": False,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "counter",
                                "encodings": {
                                    "value": {"fieldName": "sum(est_hours_saved)", "displayName": "Est. Hours Saved"}
                                },
                                "frame": {"showTitle": True, "title": "Est. Hours Saved"},
                            },
                        },
                        "position": {"x": 5, "y": 2, "width": 1, "height": 2},
                    },
                    # Charts Row 1
                    {
                        "widget": {
                            "name": "chart_by_status",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [
                                            {"name": "status", "expression": "`status`"},
                                            {"name": "count(request_id)", "expression": "COUNT(`request_id`)"},
                                        ],
                                        "disaggregated": False,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 3,
                                "widgetType": "bar",
                                "encodings": {
                                    "x": {"fieldName": "status", "scale": {"type": "categorical"}, "displayName": "Workflow Status"},
                                    "y": {"fieldName": "count(request_id)", "scale": {"type": "quantitative"}, "displayName": "Cases"},
                                },
                                "frame": {"showTitle": True, "title": "Cases by Workflow Status"},
                            },
                        },
                        "position": {"x": 0, "y": 4, "width": 4, "height": 6},
                    },
                    {
                        "widget": {
                            "name": "chart_classification_pie",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [
                                            {"name": "classification", "expression": "`classification`"},
                                            {"name": "count(request_id)", "expression": "COUNT(`request_id`)"},
                                        ],
                                        "disaggregated": False,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 3,
                                "widgetType": "pie",
                                "encodings": {
                                    "angle": {"fieldName": "count(request_id)", "scale": {"type": "quantitative"}, "displayName": "Cases"},
                                    "color": {"fieldName": "classification", "scale": {"type": "categorical"}, "displayName": "Classification"},
                                },
                                "frame": {"showTitle": True, "title": "Classification Mix"},
                            },
                        },
                        "position": {"x": 4, "y": 4, "width": 2, "height": 6},
                    },
                    # Charts Row 2
                    {
                        "widget": {
                            "name": "chart_exception_drivers",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_flags",
                                        "fields": [
                                            {"name": "exception_flag_label", "expression": "`exception_flag_label`"},
                                            {"name": "count(request_id)", "expression": "COUNT(`request_id`)"},
                                        ],
                                        "disaggregated": False,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 3,
                                "widgetType": "bar",
                                "encodings": {
                                    "x": {"fieldName": "count(request_id)", "scale": {"type": "quantitative"}, "displayName": "Flag Count"},
                                    "y": {"fieldName": "exception_flag_label", "scale": {"type": "categorical"}, "displayName": "Exception Driver"},
                                },
                                "frame": {"showTitle": True, "title": "Top Exception Drivers"},
                            },
                        },
                        "position": {"x": 0, "y": 10, "width": 3, "height": 6},
                    },
                    {
                        "widget": {
                            "name": "chart_store_risk",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [
                                            {"name": "store_id", "expression": "`store_id`"},
                                            {"name": "risk_band", "expression": "`risk_band`"},
                                            {"name": "count(request_id)", "expression": "COUNT(`request_id`)"},
                                        ],
                                        "disaggregated": False,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 3,
                                "widgetType": "bar",
                                "encodings": {
                                    "x": {"fieldName": "store_id", "scale": {"type": "categorical"}, "displayName": "Store"},
                                    "y": {"fieldName": "count(request_id)", "scale": {"type": "quantitative"}, "displayName": "Cases"},
                                    "color": {"fieldName": "risk_band", "scale": {"type": "categorical"}, "displayName": "Risk Band"},
                                },
                                "frame": {"showTitle": True, "title": "Volume by Store & Risk Band"},
                            },
                        },
                        "position": {"x": 3, "y": 10, "width": 3, "height": 6},
                    },
                    # Daily trend row
                    {
                        "widget": {
                            "name": "chart_daily_volume",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_daily",
                                        "fields": [
                                            {"name": "created_date", "expression": "`created_date`"},
                                            {"name": "total_cases", "expression": "`total_cases`"},
                                            {"name": "store_id", "expression": "`store_id`"},
                                        ],
                                        "disaggregated": True,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 3,
                                "widgetType": "bar",
                                "encodings": {
                                    "x": {"fieldName": "created_date", "scale": {"type": "temporal"}, "displayName": "Date"},
                                    "y": {"fieldName": "total_cases", "scale": {"type": "quantitative"}, "displayName": "Total Cases"},
                                    "color": {"fieldName": "store_id", "scale": {"type": "categorical"}, "displayName": "Store"},
                                },
                                "frame": {"showTitle": True, "title": "Daily Case Volume by Store"},
                            },
                        },
                        "position": {"x": 0, "y": 16, "width": 6, "height": 5},
                    },
                ],
            },
            {
                "name": "evidence_audit",
                "displayName": "Case Evidence & Audit",
                "pageType": "PAGE_TYPE_CANVAS",
                "layout": [
                    {
                        "widget": {
                            "name": "header_audit",
                            "multilineTextboxSpec": {
                                "lines": [
                                    "## Case Evidence, AI Decisions & Compliance Audit Trail",
                                    "Inspect every return case, its AI advisory recommendation, human decision, and corresponding immutable audit events."
                                ]
                            },
                        },
                        "position": {"x": 0, "y": 0, "width": 6, "height": 2},
                    },
                    {
                        "widget": {
                            "name": "kpi_completed",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [
                                            {"name": "sum(is_completed)", "expression": "SUM(`is_completed`)"}
                                        ],
                                        "disaggregated": False,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "counter",
                                "encodings": {
                                    "value": {"fieldName": "sum(is_completed)", "displayName": "Completed Cases"}
                                },
                                "frame": {"showTitle": True, "title": "Completed Cases"},
                            },
                        },
                        "position": {"x": 0, "y": 2, "width": 2, "height": 2},
                    },
                    {
                        "widget": {
                            "name": "kpi_approved_refund",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_kpis",
                                        "fields": [
                                            {"name": "approved_refund_usd", "expression": "`approved_refund_usd`"}
                                        ],
                                        "disaggregated": True,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "counter",
                                "encodings": {
                                    "value": {"fieldName": "approved_refund_usd", "displayName": "Approved Refund ($)"}
                                },
                                "frame": {"showTitle": True, "title": "Approved Refund ($)"},
                            },
                        },
                        "position": {"x": 2, "y": 2, "width": 2, "height": 2},
                    },
                    {
                        "widget": {
                            "name": "kpi_audit_events",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_audit_count",
                                        "fields": [
                                            {"name": "audit_events", "expression": "`audit_events`"}
                                        ],
                                        "disaggregated": True,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "counter",
                                "encodings": {
                                    "value": {"fieldName": "audit_events", "displayName": "Audit Events"}
                                },
                                "frame": {"showTitle": True, "title": "Total Audit Events"},
                            },
                        },
                        "position": {"x": 4, "y": 2, "width": 2, "height": 2},
                    },
                    {
                        "widget": {
                            "name": "table_cases",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [
                                            {"name": "request_id", "expression": "`request_id`"},
                                            {"name": "store_id", "expression": "`store_id`"},
                                            {"name": "order_id", "expression": "`order_id`"},
                                            {"name": "product_name", "expression": "`product_name`"},
                                            {"name": "requested_amount", "expression": "`requested_amount`"},
                                            {"name": "priority", "expression": "`priority`"},
                                            {"name": "risk_score", "expression": "`risk_score`"},
                                            {"name": "status", "expression": "`status`"},
                                            {"name": "ai_suggested_action", "expression": "`ai_suggested_action`"},
                                            {"name": "decided_by", "expression": "`decided_by`"},
                                        ],
                                        "disaggregated": True,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "table",
                                "encodings": {
                                    "columns": [
                                        {"fieldName": "request_id", "displayName": "Case ID"},
                                        {"fieldName": "store_id", "displayName": "Store"},
                                        {"fieldName": "order_id", "displayName": "Order"},
                                        {"fieldName": "product_name", "displayName": "Product"},
                                        {"fieldName": "requested_amount", "displayName": "Amount"},
                                        {"fieldName": "priority", "displayName": "Priority"},
                                        {"fieldName": "risk_score", "displayName": "Risk"},
                                        {"fieldName": "status", "displayName": "Status"},
                                        {"fieldName": "ai_suggested_action", "displayName": "AI Suggestion"},
                                        {"fieldName": "decided_by", "displayName": "Decided By"},
                                    ]
                                },
                                "frame": {"showTitle": True, "title": "Return Cases & Decisions"},
                            },
                        },
                        "position": {"x": 0, "y": 4, "width": 6, "height": 7},
                    },
                    {
                        "widget": {
                            "name": "table_audit",
                            "queries": [
                                {
                                    "name": "main_query",
                                    "query": {
                                        "datasetName": "ds_audit",
                                        "fields": [
                                            {"name": "created_at", "expression": "`created_at`"},
                                            {"name": "request_id", "expression": "`request_id`"},
                                            {"name": "store_id", "expression": "`store_id`"},
                                            {"name": "action", "expression": "`action`"},
                                            {"name": "actor_name", "expression": "`actor_name`"},
                                            {"name": "actor_role", "expression": "`actor_role`"},
                                            {"name": "detail", "expression": "`detail`"},
                                        ],
                                        "disaggregated": True,
                                    },
                                }
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "table",
                                "encodings": {
                                    "columns": [
                                        {"fieldName": "created_at", "displayName": "Timestamp"},
                                        {"fieldName": "request_id", "displayName": "Case ID"},
                                        {"fieldName": "store_id", "displayName": "Store"},
                                        {"fieldName": "action", "displayName": "Action"},
                                        {"fieldName": "actor_name", "displayName": "Actor"},
                                        {"fieldName": "actor_role", "displayName": "Role"},
                                        {"fieldName": "detail", "displayName": "Evidence Detail"},
                                    ]
                                },
                                "frame": {"showTitle": True, "title": "Immutable Audit Trail"},
                            },
                        },
                        "position": {"x": 0, "y": 11, "width": 6, "height": 7},
                    },
                ],
            },
            {
                "name": "filters",
                "displayName": "Filters",
                "pageType": "PAGE_TYPE_GLOBAL_FILTERS",
                "layout": [
                    {
                        "widget": {
                            "name": "filter_store",
                            "queries": [
                                {
                                    "name": "ds_cases_store_id",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [{"name": "store_id", "expression": "`store_id`"}],
                                        "disaggregated": False,
                                    },
                                },
                                {
                                    "name": "ds_flags_store_id",
                                    "query": {
                                        "datasetName": "ds_flags",
                                        "fields": [{"name": "store_id", "expression": "`store_id`"}],
                                        "disaggregated": False,
                                    },
                                },
                                {
                                    "name": "ds_daily_store_id",
                                    "query": {
                                        "datasetName": "ds_daily",
                                        "fields": [{"name": "store_id", "expression": "`store_id`"}],
                                        "disaggregated": False,
                                    },
                                },
                                {
                                    "name": "ds_audit_store_id",
                                    "query": {
                                        "datasetName": "ds_audit",
                                        "fields": [{"name": "store_id", "expression": "`store_id`"}],
                                        "disaggregated": False,
                                    },
                                },
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "filter-multi-select",
                                "encodings": {
                                    "fields": [
                                        {"fieldName": "store_id", "queryName": "ds_cases_store_id"},
                                        {"fieldName": "store_id", "queryName": "ds_flags_store_id"},
                                        {"fieldName": "store_id", "queryName": "ds_daily_store_id"},
                                        {"fieldName": "store_id", "queryName": "ds_audit_store_id"},
                                    ]
                                },
                                "frame": {"showTitle": True, "title": "Store"},
                            },
                        },
                        "position": {"x": 0, "y": 0, "width": 2, "height": 2},
                    },
                    {
                        "widget": {
                            "name": "filter_priority",
                            "queries": [
                                {
                                    "name": "ds_cases_priority",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [{"name": "priority", "expression": "`priority`"}],
                                        "disaggregated": False,
                                    },
                                },
                                {
                                    "name": "ds_flags_priority",
                                    "query": {
                                        "datasetName": "ds_flags",
                                        "fields": [{"name": "priority", "expression": "`priority`"}],
                                        "disaggregated": False,
                                    },
                                },
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "filter-multi-select",
                                "encodings": {
                                    "fields": [
                                        {"fieldName": "priority", "queryName": "ds_cases_priority"},
                                        {"fieldName": "priority", "queryName": "ds_flags_priority"},
                                    ]
                                },
                                "frame": {"showTitle": True, "title": "Priority"},
                            },
                        },
                        "position": {"x": 2, "y": 0, "width": 2, "height": 2},
                    },
                    {
                        "widget": {
                            "name": "filter_status",
                            "queries": [
                                {
                                    "name": "ds_cases_status",
                                    "query": {
                                        "datasetName": "ds_cases",
                                        "fields": [{"name": "status", "expression": "`status`"}],
                                        "disaggregated": False,
                                    },
                                },
                                {
                                    "name": "ds_flags_status",
                                    "query": {
                                        "datasetName": "ds_flags",
                                        "fields": [{"name": "status", "expression": "`status`"}],
                                        "disaggregated": False,
                                    },
                                },
                            ],
                            "spec": {
                                "version": 2,
                                "widgetType": "filter-multi-select",
                                "encodings": {
                                    "fields": [
                                        {"fieldName": "status", "queryName": "ds_cases_status"},
                                        {"fieldName": "status", "queryName": "ds_flags_status"},
                                    ]
                                },
                                "frame": {"showTitle": True, "title": "Status"},
                            },
                        },
                        "position": {"x": 4, "y": 0, "width": 2, "height": 2},
                    },
                ],
            },
        ],
    }


def main() -> None:
    from databricks.sdk import WorkspaceClient
    from databricks.sdk.service.dashboards import Dashboard

    spec = build_dashboard_spec()
    out_file = Path(__file__).resolve().parent.parent / "powerbi" / "returnflow_ai_bi_dashboard.lvdash.json"
    out_file.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(spec, indent=2)
    out_file.write_text(serialized)
    print(f"Saved dashboard JSON to {out_file}")

    w = WorkspaceClient(profile="diggibyte-hackathon")

    # Reuse existing dashboard with the same name if already created
    existing_id = None
    for d in w.lakeview.list():
        if d.display_name == DISPLAY_NAME:
            existing_id = d.dashboard_id
            break

    if existing_id:
        dash = w.lakeview.update(
            dashboard_id=existing_id,
            dashboard=Dashboard(
                display_name=DISPLAY_NAME,
                serialized_dashboard=serialized,
                warehouse_id=WAREHOUSE_ID,
            ),
        )
        print(f"Updated existing dashboard: {dash.dashboard_id}")
    else:
        dash = w.lakeview.create(
            Dashboard(
                display_name=DISPLAY_NAME,
                parent_path=PARENT_PATH,
                serialized_dashboard=serialized,
                warehouse_id=WAREHOUSE_ID,
            )
        )
        print(f"Created new dashboard: {dash.dashboard_id}")

    pub = w.lakeview.publish(
        dashboard_id=dash.dashboard_id,
        embed_credentials=True,
        warehouse_id=WAREHOUSE_ID,
    )
    host = (w.config.host or "https://diggibyte.databricks.com").rstrip("/")
    print(f"PUBLISHED_ID={dash.dashboard_id}")
    print(f"DRAFT_URL={host}/sql/dashboardsv3/{dash.dashboard_id}")
    print(f"PUBLISHED_URL={host}/dashboardsv3/{dash.dashboard_id}/published?o=7474644116043573")
    print(f"EMBED_CREDENTIALS={pub.embed_credentials}")
    print(f"PATH={dash.path}")


if __name__ == "__main__":
    main()
