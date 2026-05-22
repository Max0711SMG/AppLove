# Studsale — Lego Minifigure Reselling Tracker (PRD)

## Original Problem Statement
"I need an App where I can Track my whole Lego Minifigure Reselling Business. Tracking my Stock, collections I bought, figures I sold, All analytics, Graphs etc. A Professional, detailed and clean Tracker for the stuff I do, to Document it all, have all Info ready and good overview. I can manage Everything."

## Architecture
- **Backend**: FastAPI + MongoDB (motor). Emergent Object Storage for images.
- **Frontend**: React 19 + React Router 7 + Recharts + Tailwind/Shadcn UI.
- **Language**: 100% German (de-DE).
- **Currency**: EUR (€).
- **Auth**: None — single-user app.
- **Design**: Swiss/Industrial High-Contrast — Cabinet Grotesk + Satoshi + JetBrains Mono. Lego primary accents (red/blue/yellow/green) as semantic markers.

## User Personas
- Solo reseller managing a personal Lego minifigure flipping business across eBay/Kleinanzeigen/BrickLink/etc.

## Core Requirements
- Track every minifigure: serial_number, name, theme, condition, purchase, sale, extras, photos, notes, status (in_stock / sold / gallery).
- Track collections/lots as separate purchases with own purchase_price.
- Track general (global) expenses.
- **Cashflow Profit Logic** (P0, verified 2026-05-22):
  `Gewinn = Σ Verkäufe − Σ Collection-Käufe − Σ Einzelfigur-Käufe (ohne Collection) − Σ Extras − Σ globale Ausgaben`
  Scenario verified: 100€ Collection + 10€ Ausgaben + 120€ Verkauf → **+10€ Gewinn** ✓
- Dashboard with KPIs and time-series chart (Cashflow per period).
- Detailed analytics: revenue/profit over time, by platform, best sellers.
- Searchable, filterable inventory grid.
- Sales ledger.
- Image upload (multi) per minifigure.
- PDF/PNG report exports.
- Date-range filter (1d/7d/30d/All/Custom) on dashboard & analytics.
- Mobile / iPad / Desktop responsive.

## What's been implemented
### 2026-05-22 — Cashflow Refactor (latest)
- ✅ `/api/analytics/summary` rewritten to true Cashflow logic with fields: `revenue`, `collection_costs`, `standalone_costs`, `extras_costs`, `global_expenses`, `total_outflow`, `cashflow_profit`, `stock_value`, `roi`.
- ✅ `/api/analytics/timeseries` aggregates revenue (sale_date) + all cost components (purchase_date, expense date) per period. Profit per period = revenue − cost.
- ✅ `eff_date()` helper: falls back to `created_at` when `purchase_date` / `sale_date` is empty, so legacy data still appears in charts.
- ✅ Dashboard KPI "Gewinn (Cashflow)" replaces brutto/netto.
- ✅ Analytics page KPIs updated to Cashflow-Gewinn + total_outflow.
- ✅ Reports page updated to show Cashflow-Gewinn instead of Brutto/Netto split.
- ✅ Chart bars made thinner (maxBarSize 48/56 → 18/20, barCategoryGap 35%).
- ✅ Backend tests rewritten — 26/26 pytest pass including user scenario.

### Earlier (2026-05-21 ←)
- ✅ Backend CRUD: `/api/minifigures`, `/api/collections`, `/api/expenses`.
- ✅ Image upload via Emergent Object Storage.
- ✅ Extra-expenses model (`extras: [{label, amount}]`).
- ✅ Dashboard, Inventory, MinifigureForm, MinifigureDetail, Sales, Analytics, Collections, Expenses, Reports, Drafts, Gallery pages.
- ✅ German UI translation (i18n.js).
- ✅ Responsive layout — mobile top bar + slide-in drawer; 2-col KPI on iPhone, 5/6-col on desktop.
- ✅ Swiss/Industrial design with red accent stripes.
- ✅ Date-range filtering (1d/7d/30d/All/Custom).
- ✅ PDF & PNG export of Reports.
- ✅ ConfirmDialog for delete actions.
- ✅ Draft / Gallery status tracking.

## Prioritized Backlog
### P1
- Vergleichs-Modus (this month vs last month) KPI-Delta.
- CSV import/export of inventory & sales.
- Multiple photos per figure + lightbox in detail view.
### P2
- Dark/Light mode toggle.
- Automated monthly reports via email (Resend).
- Bulk-edit (mark multiple as sold).
- Cashflow line chart (separate from bar chart).
### P3
- BrickLink market price suggestion.
- Free-form tags/categories per figure.
- Reminders for unsold figures > 90 days.
- Multi-user / cloud sync.

## Open Minor Backend Items (from iteration_4)
- Legacy field `cost_of_sold` kept for back-compat; can deprecate.
- `standalone_costs`/`extras_costs` return int 0 instead of float 0.0 when no data (cosmetic).

## Health Check
- ✅ Cashflow math verified (backend tests 26/26 pass).
- ✅ Frontend KPIs & charts display Cashflow correctly.
- ✅ Chart bars thinner.
- 🟢 No mocked APIs. Single-user, no auth.
