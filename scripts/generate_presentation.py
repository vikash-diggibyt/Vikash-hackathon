from __future__ import annotations

from pathlib import Path
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt

# Brand Palette
OBSIDIAN = RGBColor(15, 23, 42)     # #0F172A
DARK_CARD = RGBColor(30, 41, 59)    # #1E293B
INDIGO = RGBColor(79, 70, 229)      # #4F46E5
VIOLET = RGBColor(124, 58, 237)     # #7C3AED
EMERALD = RGBColor(16, 185, 129)    # #10B981
AMBER = RGBColor(245, 158, 11)      # #F59E0B
ROSE = RGBColor(239, 68, 68)        # #EF4444
SKY = RGBColor(14, 165, 233)        # #0EA5E9
SLATE = RGBColor(100, 116, 139)     # #64748B
LIGHT_BG = RGBColor(244, 245, 249)  # #F4F5F9
WHITE = RGBColor(255, 255, 255)
BORDER = RGBColor(226, 232, 240)
SOFT_INDIGO = RGBColor(238, 242, 255)
SOFT_EMERALD = RGBColor(236, 253, 245)
SOFT_AMBER = RGBColor(255, 251, 235)
SOFT_ROSE = RGBColor(254, 242, 242)

SLIDE_W = Inches(13.333)
SLIDE_H = Inches(7.5)
FONT = "Calibri"


def set_bg(slide, color: RGBColor):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rect(slide, left, top, width, height, fill_color, border_color=None, radius=True):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    shp = slide.shapes.add_shape(shape_type, left, top, width, height)
    shp.fill.solid()
    shp.fill.fore_color.rgb = fill_color
    if border_color:
        shp.line.color.rgb = border_color
        shp.line.width = Pt(1)
    else:
        shp.line.fill.background()
    if radius and len(shp.adjustments) > 0:
        shp.adjustments[0] = 0.08
    return shp


def add_text(slide, left, top, width, height, text, size=14, color=OBSIDIAN, bold=False, align=PP_ALIGN.LEFT, line_spacing=1.2):
    tb = slide.shapes.add_textbox(left, top, width, height)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = Inches(0.05)
    tf.margin_right = Inches(0.05)
    tf.margin_top = Inches(0.03)
    tf.margin_bottom = Inches(0.03)
    p = tf.paragraphs[0]
    p.alignment = align
    p.line_spacing = line_spacing
    run = p.add_run()
    run.text = text
    run.font.name = FONT
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    return tb


def add_header(slide, kicker, title, subtitle=""):
    add_rect(slide, Inches(0), Inches(0), SLIDE_W, Inches(0.08), INDIGO, radius=False)
    add_text(slide, Inches(0.7), Inches(0.45), Inches(10), Inches(0.32), kicker.upper(), size=11, color=INDIGO, bold=True)
    add_text(slide, Inches(0.7), Inches(0.72), Inches(11.8), Inches(0.65), title, size=30, color=OBSIDIAN, bold=True)
    if subtitle:
        add_text(slide, Inches(0.7), Inches(1.32), Inches(11.5), Inches(0.42), subtitle, size=14, color=SLATE)


def add_footer(slide, page_num, total=11):
    add_rect(slide, Inches(0.7), Inches(6.95), Inches(11.9), Inches(0.015), BORDER, radius=False)
    add_text(slide, Inches(0.7), Inches(7.02), Inches(8), Inches(0.32), "ReturnFlow · Retail Returns Exception Desk · Synthetic Demo Data Only", size=9.5, color=SLATE)
    add_text(slide, Inches(11.4), Inches(7.02), Inches(1.2), Inches(0.32), f"{page_num} / {total}", size=9.5, color=SLATE, align=PP_ALIGN.RIGHT, bold=True)


def build_deck(out_path: Path):
    prs = Presentation()
    prs.slide_width = SLIDE_W
    prs.slide_height = SLIDE_H
    blank = prs.slide_layouts[6]

    # ─── SLIDE 1: Title ───────────────────────────────────────────────
    s1 = prs.slides.add_slide(blank)
    set_bg(s1, OBSIDIAN)
    # Decorative accent blocks
    add_rect(s1, Inches(9.5), Inches(-0.6), Inches(4.5), Inches(8.6), DARK_CARD, radius=False)
    add_rect(s1, Inches(0), Inches(0), Inches(0.14), SLIDE_H, INDIGO, radius=False)

    badge = add_rect(s1, Inches(0.9), Inches(1.5), Inches(4.0), Inches(0.42), INDIGO)
    add_text(s1, Inches(1.05), Inches(1.54), Inches(3.7), Inches(0.35), "HACKATHON 2026  ·  RETAIL OPERATIONS", size=10.5, color=WHITE, bold=True, align=PP_ALIGN.CENTER)

    add_text(s1, Inches(0.9), Inches(2.2), Inches(8.2), Inches(1.1), "ReturnFlow", size=60, color=WHITE, bold=True)
    add_text(s1, Inches(0.9), Inches(3.25), Inches(8.1), Inches(0.9), "Retail Returns Exception Desk", size=28, color=RGBColor(199, 210, 254), bold=True)
    add_text(s1, Inches(0.9), Inches(4.15), Inches(7.8), Inches(0.95),
             "End-to-end document extraction, ERP & policy validation, explainable risk scoring,\nDatabricks AI advisory recommendations, human approval gates, and live BI analytics.",
             size=15, color=RGBColor(203, 213, 225), line_spacing=1.35)

    add_text(s1, Inches(0.9), Inches(5.7), Inches(7.8), Inches(0.35), "Presented by  Vikash Kumar  ·  Diggibyte AI Day", size=14, color=WHITE, bold=True)
    add_text(s1, Inches(0.9), Inches(6.08), Inches(8.2), Inches(0.35), "Live App:  https://vikash-hackathon-7474644116043573.aws.databricksapps.com", size=11.5, color=RGBColor(129, 140, 248))

    # Right stats column
    hero_stats = [
        ("React 18 + FastAPI", "Full-Stack Databricks App"),
        ("Claude Haiku 5.5", "Unity Gateway + Guardrails"),
        ("Databricks SSO", "Fail-Closed RBAC Security"),
        ("4 Gold BI Views", "Lakeview AI/BI + Power BI"),
    ]
    for idx, (val, lbl) in enumerate(hero_stats):
        y = Inches(1.5 + idx * 1.2)
        add_rect(s1, Inches(9.95), y, Inches(2.85), Inches(0.95), RGBColor(15, 23, 42), border_color=RGBColor(51, 65, 85))
        add_text(s1, Inches(10.15), y + Inches(0.16), Inches(2.45), Inches(0.36), val, size=15, color=WHITE, bold=True)
        add_text(s1, Inches(10.15), y + Inches(0.54), Inches(2.45), Inches(0.3), lbl, size=10.5, color=RGBColor(148, 163, 184))

    # ─── SLIDE 2: Problem Statement ───────────────────────────────────
    s2 = prs.slides.add_slide(blank)
    set_bg(s2, LIGHT_BG)
    add_header(s2, "Business Scenario", "Why Retail Return Operations Break Down",
               "Manual hand-offs across email, spreadsheets, and disconnected apps create delays and risk.")

    pains = [
        ("01", "Unstructured Intake", "Requests arrive via emails, PDFs, and notes — staff re-key order IDs, SKUs, and amounts into spreadsheets.", ROSE),
        ("02", "Disconnected Context", "Order history and store return policies live in ERP/reference tables separate from approval threads.", AMBER),
        ("03", "Opaque Approvals", "No single queue for ownership or status; high-value and out-of-window exceptions slip through or stall.", INDIGO),
        ("04", "Weak Auditability", "Difficult to trace who requested, what AI suggested, why a refund was approved, and who signed off.", SKY),
    ]
    for i, (num, head, desc, col) in enumerate(pains):
        col_i = i % 2
        row_i = i // 2
        x = Inches(0.7 + col_i * 6.1)
        y = Inches(2.05 + row_i * 2.1)
        add_rect(s2, x, y, Inches(5.8), Inches(1.8), WHITE, border_color=BORDER)
        add_rect(s2, x, y, Inches(0.12), Inches(1.8), col, radius=False)
        add_text(s2, x + Inches(0.35), y + Inches(0.25), Inches(0.9), Inches(0.45), num, size=24, color=col, bold=True)
        add_text(s2, x + Inches(0.35), y + Inches(0.72), Inches(5.1), Inches(0.38), head, size=18, color=OBSIDIAN, bold=True)
        add_text(s2, x + Inches(0.35), y + Inches(1.12), Inches(5.1), Inches(0.55), desc, size=12.5, color=SLATE, line_spacing=1.25)

    add_rect(s2, Inches(0.7), Inches(6.22), Inches(11.9), Inches(0.55), SOFT_INDIGO, border_color=RGBColor(199, 210, 254))
    add_text(s2, Inches(0.95), Inches(6.32), Inches(11.4), Inches(0.35),
             "Goal:  Deliver one focused, role-aware workflow — extract details, flag exceptions, advise with AI, gate on humans, and track everything.",
             size=12.5, color=INDIGO, bold=True)
    add_footer(s2, 2)

    # ─── SLIDE 3: End-to-End Solution Pipeline ────────────────────────
    s3 = prs.slides.add_slide(blank)
    set_bg(s3, LIGHT_BG)
    add_header(s3, "Solution Overview", "One Unified Workflow From Email to Audit Trail",
               "Six deterministic stages ensure speed, accuracy, explainability, and human control.")

    stages = [
        ("1", "Intake", "Free text, .txt/.eml upload, or guided ERP form", INDIGO),
        ("2", "Extract", "Live pre-check parses order, SKU, amount, date & reason", SKY),
        ("3", "Verify", "Lookup synthetic ERP orders & store policies", VIOLET),
        ("4", "Score", "Explainable 0–100 risk + exception flags", AMBER),
        ("5", "AI Advise", "Claude Haiku summary & action (read-only)", EMERALD),
        ("6", "Human Gate", "Manager approve/reject + mandatory audit note", ROSE),
    ]
    for i, (num, title, desc, col) in enumerate(stages):
        x = Inches(0.65 + i * 2.02)
        y = Inches(2.25)
        add_rect(s3, x, y, Inches(1.86), Inches(2.65), WHITE, border_color=BORDER)
        circle = s3.shapes.add_shape(MSO_SHAPE.OVAL, x + Inches(0.63), y + Inches(0.3), Inches(0.6), Inches(0.6))
        circle.fill.solid()
        circle.fill.fore_color.rgb = col
        circle.line.fill.background()
        add_text(s3, x + Inches(0.63), y + Inches(0.38), Inches(0.6), Inches(0.45), num, size=18, color=WHITE, bold=True, align=PP_ALIGN.CENTER)
        add_text(s3, x + Inches(0.15), y + Inches(1.05), Inches(1.56), Inches(0.38), title, size=15, color=OBSIDIAN, bold=True, align=PP_ALIGN.CENTER)
        add_text(s3, x + Inches(0.15), y + Inches(1.48), Inches(1.56), Inches(0.95), desc, size=11, color=SLATE, align=PP_ALIGN.CENTER, line_spacing=1.25)

    # Bottom value bar
    metrics = [
        ("Safe Stops", "NEEDS_INFO & UNSUPPORTED never enter approval"),
        ("Human-in-the-Loop", "Even low-risk returns require manager confirmation"),
        ("Single Source of Truth", "Unity Catalog tables + immutable audit log"),
    ]
    for i, (head, desc) in enumerate(metrics):
        x = Inches(0.7 + i * 4.05)
        add_rect(s3, x, Inches(5.35), Inches(3.8), Inches(1.15), OBSIDIAN)
        add_text(s3, x + Inches(0.25), Inches(5.55), Inches(3.3), Inches(0.35), head, size=14, color=RGBColor(165, 180, 252), bold=True)
        add_text(s3, x + Inches(0.25), Inches(5.92), Inches(3.3), Inches(0.45), desc, size=11.5, color=WHITE)
    add_footer(s3, 3)

    # ─── SLIDE 4: Role-Based Access Control ───────────────────────────
    s4 = prs.slides.add_slide(blank)
    set_bg(s4, LIGHT_BG)
    add_header(s4, "Security & Governance", "Four Roles With Separation of Duties",
               "Verified via Databricks Workspace SSO — backend enforces exact visibility and actions per role.")

    roles_data = [
        ("Customer Service", "Priya Nair", "Own Cases", True, False, False, SKY),
        ("Store Associate", "Arjun Das", "Store S01 · Own Cases", True, False, False, EMERALD),
        ("Store Manager", "Leela Krishnan", "Store S01 · All Store Cases", False, True, True, AMBER),
        ("Ops Manager", "Farhan Ali", "All Stores (S01 + S02)", False, False, True, VIOLET),
    ]
    headers = ["Role", "Persona", "Data Scope", "Submit", "Approve", "BI & AI/BI Link"]
    col_xs = [Inches(0.7), Inches(3.1), Inches(5.1), Inches(8.1), Inches(9.5), Inches(10.9)]
    col_ws = [Inches(2.3), Inches(1.9), Inches(2.9), Inches(1.3), Inches(1.3), Inches(1.7)]

    add_rect(s4, Inches(0.7), Inches(2.1), Inches(11.9), Inches(0.6), OBSIDIAN, radius=False)
    for hx, hw, htxt in zip(col_xs, col_ws, headers):
        add_text(s4, hx + Inches(0.1), Inches(2.22), hw - Inches(0.15), Inches(0.35), htxt.upper(), size=11, color=WHITE, bold=True)

    for idx, (rname, persona, scope, can_sub, can_app, can_bi, col) in enumerate(roles_data):
        y = Inches(2.72 + idx * 0.85)
        add_rect(s4, Inches(0.7), y, Inches(11.9), Inches(0.82), WHITE, border_color=BORDER, radius=False)
        add_rect(s4, Inches(0.7), y, Inches(0.1), Inches(0.82), col, radius=False)
        add_text(s4, col_xs[0] + Inches(0.18), y + Inches(0.24), col_ws[0], Inches(0.35), rname, size=14, color=OBSIDIAN, bold=True)
        add_text(s4, col_xs[1] + Inches(0.1), y + Inches(0.24), col_ws[1], Inches(0.35), persona, size=13, color=SLATE)
        add_text(s4, col_xs[2] + Inches(0.1), y + Inches(0.24), col_ws[2], Inches(0.35), scope, size=12.5, color=OBSIDIAN)
        add_text(s4, col_xs[3] + Inches(0.1), y + Inches(0.24), col_ws[3], Inches(0.35), "YES" if can_sub else "—", size=12.5, color=EMERALD if can_sub else SLATE, bold=can_sub)
        add_text(s4, col_xs[4] + Inches(0.1), y + Inches(0.24), col_ws[4], Inches(0.35), "YES (S01)" if can_app else "—", size=12.5, color=AMBER if can_app else SLATE, bold=can_app)
        add_text(s4, col_xs[5] + Inches(0.1), y + Inches(0.24), col_ws[5], Inches(0.35), "YES" if can_bi else "—", size=12.5, color=INDIGO if can_bi else SLATE, bold=can_bi)

    add_rect(s4, Inches(0.7), Inches(6.22), Inches(11.9), Inches(0.55), SOFT_EMERALD, border_color=RGBColor(167, 243, 208))
    add_text(s4, Inches(0.95), Inches(6.32), Inches(11.4), Inches(0.35),
             "Security Hardening:  Production disables free-text email login. Unauthenticated API calls fail closed (HTTP 401). Unauthorized access writes DENY audit events.",
             size=12, color=RGBColor(6, 95, 70), bold=True)
    add_footer(s4, 4)

    # ─── SLIDE 5: Three Demo Journeys ─────────────────────────────────
    s5 = prs.slides.add_slide(blank)
    set_bg(s5, LIGHT_BG)
    add_header(s5, "End-to-End Demo Journey", "Three Realistic Paths Through ReturnFlow",
               "Verified with real upload files in demo_pack/sample_uploads/ matched to synthetic ERP orders.")

    journeys = [
        ("HAPPY PATH", "ORD-1001 · Cotton Tee", "$49.00 · Store S01 · Receipt OK", EMERALD, SOFT_EMERALD,
         ["1. Upload 01_happy_path_ORD-1001.txt", "2. Classified STANDARD_RETURN (P3, Risk 10)", "3. AI suggests CONFIRM_STANDARD_RETURN", "4. Store Manager approves with note", "5. Status → COMPLETED + full audit"]),
        ("EXCEPTION PATH", "ORD-1002 · Winter Jacket", "$249.00 · Store S01 · Old Purchase", AMBER, SOFT_AMBER,
         ["1. Upload 02_exception_high_amount_old.txt", "2. Flags OUTSIDE_WINDOW & AMOUNT_ABOVE_LIMIT", "3. Elevated Risk 65 (P2) · ROUTE_TO_MANAGER", "4. Store Manager rejects with note", "5. Status → REJECTED (no refund opened)"]),
        ("SAFE STOPS", "Invalid & Out-of-Scope", "Missing Fields / Payroll Request", ROSE, SOFT_ROSE,
         ["1. Missing order ID → NEEDS_INFO", "   Lists exact missing fields for requester", "2. Payroll bank-change → UNSUPPORTED", "   Blocked immediately · zero approval path", "3. Full audit event recorded for both"]),
    ]
    for i, (tag, title, sub, col, soft, steps) in enumerate(journeys):
        x = Inches(0.7 + i * 4.05)
        add_rect(s5, x, Inches(2.1), Inches(3.8), Inches(4.5), WHITE, border_color=BORDER)
        add_rect(s5, x, Inches(2.1), Inches(3.8), Inches(0.12), col, radius=False)
        add_rect(s5, x + Inches(0.25), Inches(2.4), Inches(1.75), Inches(0.32), soft)
        add_text(s5, x + Inches(0.25), Inches(2.42), Inches(1.75), Inches(0.3), tag, size=10, color=col, bold=True, align=PP_ALIGN.CENTER)
        add_text(s5, x + Inches(0.25), Inches(2.86), Inches(3.3), Inches(0.38), title, size=16.5, color=OBSIDIAN, bold=True)
        add_text(s5, x + Inches(0.25), Inches(3.24), Inches(3.3), Inches(0.32), sub, size=11.5, color=SLATE)
        add_rect(s5, x + Inches(0.25), Inches(3.65), Inches(3.3), Inches(0.015), BORDER, radius=False)
        add_text(s5, x + Inches(0.25), Inches(3.85), Inches(3.3), Inches(2.45), "\n".join(steps), size=12, color=OBSIDIAN, line_spacing=1.55)
    add_footer(s5, 5)

    # ─── SLIDE 6: Explainable Risk Scoring ────────────────────────────
    s6 = prs.slides.add_slide(blank)
    set_bg(s6, LIGHT_BG)
    add_header(s6, "Data Science Contribution", "Transparent, Explainable Risk Score (0–100)",
               "Every score shows the exact signals triggered and points contributed — no black-box rejections.")

    signals = [
        ("Outside Return Window", 30, "Purchase age exceeds store window (30d S01 / 14d S02)", ROSE),
        ("Order Not Found", 30, "Extracted order ID missing from ERP reference", ROSE),
        ("Amount Above Auto Limit", 25, "Exceeds store limit ($150 S01 / $100 S02)", AMBER),
        ("SKU Mismatch", 25, "Requested SKU differs from original order SKU", AMBER),
        ("Missing Receipt", 20, "Receipt required by store policy but absent", INDIGO),
        ("Repeat Returner (30d)", 20, "Rolling 30-day count (excludes REJECTED cases)", VIOLET),
        ("Amount Mismatch", 15, "Requested refund differs from order amount", SKY),
        ("Base Baseline", 10, "Standard baseline applied to valid return requests", EMERALD),
    ]
    for i, (label, pts, detail, col) in enumerate(signals):
        y = Inches(2.05 + i * 0.56)
        add_text(s6, Inches(0.7), y, Inches(2.9), Inches(0.38), label, size=12, color=OBSIDIAN, bold=True)
        bar_w = Inches((pts / 35.0) * 3.8)
        add_rect(s6, Inches(3.75), y + Inches(0.06), Inches(3.8), Inches(0.26), RGBColor(226, 232, 240))
        add_rect(s6, Inches(3.75), y + Inches(0.06), bar_w, Inches(0.26), col)
        add_text(s6, Inches(7.7), y + Inches(0.01), Inches(0.8), Inches(0.35), f"+{pts}", size=12, color=col, bold=True)
        add_text(s6, Inches(8.45), y + Inches(0.01), Inches(4.2), Inches(0.35), detail, size=11, color=SLATE)

    # Bands legend
    bands = [("0 · Out of Scope", SLATE), ("1–34 · Low Risk (P3)", EMERALD), ("35–69 · Elevated (P2)", AMBER), ("70–100 · High Risk (P1)", ROSE)]
    for i, (txt, col) in enumerate(bands):
        x = Inches(0.7 + i * 3.02)
        add_rect(s6, x, Inches(6.52), Inches(2.85), Inches(0.34), col)
        add_text(s6, x, Inches(6.54), Inches(2.85), Inches(0.3), txt, size=10.5, color=WHITE, bold=True, align=PP_ALIGN.CENTER)
    add_footer(s6, 6)

    # ─── SLIDE 7: Responsible AI & Guardrails ─────────────────────────
    s7 = prs.slides.add_slide(blank)
    set_bg(s7, LIGHT_BG)
    add_header(s7, "Responsible AI", "Databricks LLM Advisory With Deterministic Guardrails",
               "Claude Haiku 5.5 recommends next steps using approved context only — humans stay in control.")

    # Fallback chain
    chain = [
        ("Primary", "Unity Gateway", "system.ai.claude-haiku-5-5\nUser forwarded OAuth token", INDIGO),
        ("Fallback 1", "SQL ai_query()", "Runs on SQL Warehouse\nif Gateway is unavailable", VIOLET),
        ("Fallback 2", "Deterministic Summary", "Rule-based summary logged\nwith exact ai_source", SLATE),
    ]
    for i, (tag, title, sub, col) in enumerate(chain):
        x = Inches(0.7 + i * 4.05)
        add_rect(s7, x, Inches(2.05), Inches(3.8), Inches(1.45), WHITE, border_color=BORDER)
        add_rect(s7, x + Inches(0.22), Inches(2.22), Inches(1.05), Inches(0.28), col)
        add_text(s7, x + Inches(0.22), Inches(2.22), Inches(1.05), Inches(0.28), tag, size=9.5, color=WHITE, bold=True, align=PP_ALIGN.CENTER)
        add_text(s7, x + Inches(0.22), Inches(2.58), Inches(3.3), Inches(0.35), title, size=15.5, color=OBSIDIAN, bold=True)
        add_text(s7, x + Inches(0.22), Inches(2.94), Inches(3.3), Inches(0.45), sub, size=11, color=SLATE)

    # CAN vs CANNOT cards
    add_rect(s7, Inches(0.7), Inches(3.9), Inches(5.8), Inches(2.75), SOFT_EMERALD, border_color=RGBColor(167, 243, 208))
    add_text(s7, Inches(1.0), Inches(4.15), Inches(5.2), Inches(0.4), "WHAT THE AI CAN DO", size=13, color=RGBColor(6, 95, 70), bold=True)
    add_text(s7, Inches(1.0), Inches(4.6), Inches(5.2), Inches(1.8),
             "✓  Summarize request context in plain English\n✓  Reference retrieved ERP order & policy facts\n✓  Propose 1 of 4 allowed workflow actions\n✓  Record exact ai_source on every case & audit event",
             size=13, color=OBSIDIAN, line_spacing=1.5)

    add_rect(s7, Inches(6.8), Inches(3.9), Inches(5.8), Inches(2.75), SOFT_ROSE, border_color=RGBColor(254, 202, 202))
    add_text(s7, Inches(7.1), Inches(4.15), Inches(5.2), Inches(0.4), "WHAT THE AI CANNOT DO", size=13, color=RGBColor(153, 27, 27), bold=True)
    add_text(s7, Inches(7.1), Inches(4.6), Inches(5.2), Inches(1.8),
             "✗  Approve or reject any refund decision\n✗  Override UNSUPPORTED or NEEDS_INFO stops\n✗  Bypass Store Manager RBAC permissions\n✗  Invent order IDs, amounts, or policy rules",
             size=13, color=OBSIDIAN, line_spacing=1.5)
    add_footer(s7, 7)

    # ─── SLIDE 8: Architecture & Tech Stack ────────────────────────────
    s8 = prs.slides.add_slide(blank)
    set_bg(s8, LIGHT_BG)
    add_header(s8, "Technical Architecture", "Production-Style Full-Stack Databricks App",
               "Single deployable container serving both REST API and compiled React SPA.")

    layers = [
        ("PRESENTATION", "React 18 · Vite · Tailwind CSS · Framer Motion · Recharts", "Role-scoped SPA · Live Pre-Check · Interactive Gauges · Cross-Filtering BI · Upload Doc", INDIGO),
        ("API & SECURITY", "FastAPI · Uvicorn · Databricks Workspace SSO", "Fail-closed /api/auth/me (401) · Parameterized SQL · CSV Export · Forwarded OAuth Token", VIOLET),
        ("DOMAIN & AI", "returns_desk Python Package · Claude Haiku 5.5", "extract.py · scoring.py · rbac.py · workflow.py · llm.py · store.py", SKY),
        ("DATA & BI", "Unity Catalog · SQL Warehouse · Lakeview AI/BI · Power BI", "diggibyte_ai_day_hackathon.default.vk_returns_* · 4 Gold BI Views · Power Query M + DAX", EMERALD),
    ]
    for i, (layer, tech, desc, col) in enumerate(layers):
        y = Inches(2.05 + i * 1.15)
        add_rect(s8, Inches(0.7), y, Inches(11.9), Inches(0.96), WHITE, border_color=BORDER)
        add_rect(s8, Inches(0.7), y, Inches(2.2), Inches(0.96), col, radius=False)
        add_text(s8, Inches(0.8), y + Inches(0.32), Inches(2.0), Inches(0.35), layer, size=12, color=WHITE, bold=True, align=PP_ALIGN.CENTER)
        add_text(s8, Inches(3.15), y + Inches(0.16), Inches(9.2), Inches(0.36), tech, size=15.5, color=OBSIDIAN, bold=True)
        add_text(s8, Inches(3.15), y + Inches(0.54), Inches(9.2), Inches(0.32), desc, size=12, color=SLATE)
    add_footer(s8, 8)

    # ─── SLIDE 9: Data Engineering & BI Insights ──────────────────────
    s9 = prs.slides.add_slide(blank)
    set_bg(s9, LIGHT_BG)
    add_header(s9, "Data Engineering & BI", "Live Unity Catalog Views Powering Dual BI Experiences",
               "Verified numbers queried directly from Databricks Serverless SQL Warehouse (vikash_kumar).")

    kpis = [
        ("12", "Live Cases", "In Unity Catalog", INDIGO),
        ("31.8", "Avg Risk Score", "0–100 Explainable", AMBER),
        ("3.73h", "Avg Turnaround", "Submit to Decision", SKY),
        ("63", "Audit Events", "100% Traceable", EMERALD),
    ]
    for i, (val, title, sub, col) in enumerate(kpis):
        x = Inches(0.7 + i * 3.02)
        add_rect(s9, x, Inches(2.05), Inches(2.85), Inches(1.4), WHITE, border_color=BORDER)
        add_text(s9, x + Inches(0.25), Inches(2.22), Inches(2.35), Inches(0.58), val, size=34, color=col, bold=True)
        add_text(s9, x + Inches(0.25), Inches(2.82), Inches(2.35), Inches(0.28), title, size=13, color=OBSIDIAN, bold=True)
        add_text(s9, x + Inches(0.25), Inches(3.08), Inches(2.35), Inches(0.24), sub, size=10.5, color=SLATE)

    # Views box & Dual BI box
    add_rect(s9, Inches(0.7), Inches(3.75), Inches(6.2), Inches(2.85), WHITE, border_color=BORDER)
    add_text(s9, Inches(1.0), Inches(3.98), Inches(5.6), Inches(0.35), "4 GOLD BI VIEWS (diggibyte_ai_day_hackathon.default)", size=11.5, color=INDIGO, bold=True)
    add_text(s9, Inches(1.0), Inches(4.42), Inches(5.6), Inches(1.95),
             "•  vk_returns_vw_cases_bi  — Flattened cases, orders, policies & TAT\n"
             "•  vk_returns_vw_exception_flags_bi  — Exploded flags for slicing\n"
             "•  vk_returns_vw_daily_kpi_bi  — Daily store KPI rollups\n"
             "•  vk_returns_vw_audit_bi  — Enriched immutable audit log\n\n"
             "Catalog note: Prefixed tables in shared hackathon catalog due to\n"
             "USE CATALOG grant restriction on Terraform-managed vikash_kumar.",
             size=11.5, color=OBSIDIAN, line_spacing=1.38)

    add_rect(s9, Inches(7.2), Inches(3.75), Inches(5.4), Inches(2.85), OBSIDIAN)
    add_text(s9, Inches(7.5), Inches(3.98), Inches(4.8), Inches(0.35), "THREE BI SURFACES — ONE DATA LAYER", size=11.5, color=RGBColor(165, 180, 252), bold=True)
    add_text(s9, Inches(7.5), Inches(4.45), Inches(4.8), Inches(1.9),
             "1. In-App Operations BI\n    Framer Motion cross-filtering inside React\n\n"
             "2. Databricks AI/BI (Lakeview)\n    Published & linked directly in app sidebar\n\n"
             "3. Power BI Desktop Pack\n    Power Query M script + 17 DAX measures",
             size=12, color=WHITE, line_spacing=1.28)
    add_footer(s9, 9)

    # ─── SLIDE 10: Quality, Testing & Assumptions ─────────────────────
    s10 = prs.slides.add_slide(blank)
    set_bg(s10, LIGHT_BG)
    add_header(s10, "Engineering Rigor", "Verified Quality, Security Checks & Explicit Assumptions",
               "Built for reproducibility and honest enterprise readiness.")

    add_rect(s10, Inches(0.7), Inches(2.05), Inches(5.8), Inches(4.45), WHITE, border_color=BORDER)
    add_text(s10, Inches(1.0), Inches(2.3), Inches(5.2), Inches(0.35), "VERIFIED EVIDENCE", size=12, color=EMERALD, bold=True)
    add_text(s10, Inches(1.0), Inches(2.75), Inches(5.2), Inches(3.5),
             "✓  11 / 11 unit tests passing (tests/test_workflow.py)\n\n"
             "✓  SSO fail-closed verified (401 missing · 403 domain)\n\n"
             "✓  Fixed bottleneck logic, 30d repeat-returner window,\n     unknown intent guardrail & refresh persistence\n\n"
             "✓  Zero console / HTTP errors in live browser check\n\n"
             "✓  GitHub Actions CI/CD workflows ready\n     (ci.yml + deploy-prod.yml)\n\n"
             "✓  Local SQLite + live Databricks Unity Catalog parity",
             size=12.5, color=OBSIDIAN, line_spacing=1.25)

    add_rect(s10, Inches(6.8), Inches(2.05), Inches(5.8), Inches(4.45), WHITE, border_color=BORDER)
    add_text(s10, Inches(7.1), Inches(2.3), Inches(5.2), Inches(0.35), "ASSUMPTIONS & KNOWN LIMITATIONS", size=12, color=AMBER, bold=True)
    add_text(s10, Inches(7.1), Inches(2.75), Inches(5.2), Inches(3.5),
             "•  Synthetic data only (ORD-1001..1007, stores S01/S02)\n\n"
             "•  Document upload parses text files (.txt/.eml/.md/.csv/\n     .json), not production binary OCR/PDF scanning\n\n"
             "•  Role picker runs after Databricks SSO to demonstrate\n     all 4 personas in one session\n\n"
             "•  Store Manager scope is Store S01 (demo scope)\n\n"
             "•  Power BI Desktop requires Windows (or VM/Service)\n\n"
             "•  No live ERP, email inbox, or payment gateway writes",
             size=12.5, color=OBSIDIAN, line_spacing=1.25)
    add_footer(s10, 10)

    # ─── SLIDE 11: Closing & Live Links ───────────────────────────────
    s11 = prs.slides.add_slide(blank)
    set_bg(s11, OBSIDIAN)
    add_rect(s11, Inches(0), Inches(0), SLIDE_W, Inches(0.1), INDIGO, radius=False)

    add_text(s11, Inches(0.9), Inches(1.4), Inches(11.5), Inches(0.4), "THANK YOU", size=13, color=RGBColor(129, 140, 248), bold=True, align=PP_ALIGN.CENTER)
    add_text(s11, Inches(0.9), Inches(1.9), Inches(11.5), Inches(0.95), "ReturnFlow — Ready for Live Review", size=44, color=WHITE, bold=True, align=PP_ALIGN.CENTER)
    add_text(s11, Inches(0.9), Inches(2.9), Inches(11.5), Inches(0.6),
             "Faster exception triage  ·  Explainable decisions  ·  Responsible AI  ·  Complete audit traceability",
             size=16, color=RGBColor(203, 213, 225), align=PP_ALIGN.CENTER)

    links = [
        ("LIVE DATABRICKS APP", "https://vikash-hackathon-7474644116043573.aws.databricksapps.com"),
        ("PUBLISHED AI/BI DASHBOARD", "https://diggibyte.databricks.com/dashboardsv3/01f1fb80bd631e8da5ebcaa5b2cdb199/published?o=7474644116043573"),
        ("GITHUB REPOSITORY", "github.com/vikash-diggibyt/Vikash-hackathon"),
    ]
    for i, (lbl, url) in enumerate(links):
        y = Inches(3.85 + i * 0.92)
        add_rect(s11, Inches(2.1), y, Inches(9.1), Inches(0.72), DARK_CARD, border_color=RGBColor(51, 65, 85))
        add_text(s11, Inches(2.4), y + Inches(0.1), Inches(8.5), Inches(0.24), lbl, size=9.5, color=RGBColor(165, 180, 252), bold=True)
        add_text(s11, Inches(2.4), y + Inches(0.35), Inches(8.5), Inches(0.28), url, size=11.5, color=WHITE)

    add_text(s11, Inches(0.9), Inches(6.75), Inches(11.5), Inches(0.35),
             "Vikash Kumar  ·  Retail Returns Exception Desk  ·  Diggibyte AI Day Hackathon 2026",
             size=11.5, color=RGBColor(148, 163, 184), align=PP_ALIGN.CENTER)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(out_path))
    print(f"Saved presentation: {out_path} ({len(prs.slides)} slides)")


if __name__ == "__main__":
    target = Path(__file__).resolve().parent.parent / "demo_pack" / "ReturnFlow_Hackathon_Presentation.pptx"
    build_deck(target)
