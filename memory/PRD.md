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
- Solo reseller managing a personal Lego minifigure flipping business across eBay/BrickLink/Vinted/local.

## Core Requirements (static)
- Track every minifigure: identification (SKU, name, theme, set, condition), purchase details, sale details, **extras (Zusatzkosten)**, photos, notes, status (Im Bestand / Verkauft).
- Auto-compute profit = sale_price − purchase_price − sum(extras).
- Dashboard with KPIs and time-series chart.
- Detailed analytics: revenue/profit over time, profit by theme, revenue by platform, best sellers.
- Searchable, filterable inventory grid.
- Sales ledger.
- Image upload (multi) per minifigure.
- Mobile / iPad / Desktop responsive.

## What's been implemented (2026-05-22)
- ✅ Backend CRUD: `/api/minifigures` (create/list/get/update/delete) with filters (status/theme/search).
- ✅ Image upload via Emergent Object Storage: `/api/upload` + `/api/files/{path}` serving.
- ✅ Extra-expenses model (`extras: [{label, amount}]`) integrated in profit + analytics.
- ✅ Analytics endpoints: `/summary`, `/timeseries`, `/by-theme`, `/by-platform`, `/best-sellers`, `/themes`.
- ✅ Dashboard, Inventory, MinifigureForm, MinifigureDetail, Sales, Analytics pages.
- ✅ German UI translation (i18n.js).
- ✅ Responsive layout — mobile top bar + slide-in drawer (lg breakpoint); 2-col KPI on iPhone, 5-col on desktop; grid cards adapt 1/2/3/4 columns.
- ✅ Polished Swiss/Industrial design — red accent stripes on header & KPIs, JetBrains Mono for data, sharp corners, hover transitions.
- ✅ Testing: 24/24 pytest pass, all UI flows verified.

## Prioritized Backlog
- **P1**: CSV import/export of inventory & sales.
- **P1**: Dashboard date-range filter (last 7/30/90 days, custom).
- **P2**: Expense categories with totals (e.g. shipping vs. supplies pie chart).
- **P2**: PDF export of sales ledger.
- **P2**: Bulk-edit (mark multiple as sold).
- **P3**: BrickLink price suggestion via API.
- **P3**: Multi-user / cloud sync if needed later.

## Next Tasks List
1. CSV export of Sales table.
2. Date-range picker on Dashboard.
3. Photo lightbox in detail view.
