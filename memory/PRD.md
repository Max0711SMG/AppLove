# Studsale — Lego Minifigure Reselling Tracker (PRD)

## Original Problem Statement
"I need an App where I can Track my whole Lego Minifigure Reselling Business. Tracking my Stock, collections I bought, figures I sold, All analytics, Graphs etc. A Professional, detailed and clean Tracker for the stuff I do, to Document it all, have all Info ready and good overview. I can manage Everything."

## Architecture
- **Backend**: FastAPI + MongoDB (motor). Emergent Object Storage for images.
- **Frontend**: React 19 + React Router 7 + Recharts + Tailwind/Shadcn UI.
- **Language**: 100% German (de-DE).
- **Currency**: EUR (€).
- **Auth**: None — single-user app.

## Core Cashflow Model (verified 2026-05-22)
- **Sammlungspreis** bleibt PAUSCHAL — wird NICHT auf Figuren aufgeteilt.
- **Figur (Standalone)**: hat eigenen `purchase_price` + `extras`.
- **Figur (aus Sammlung)**: `purchase_price = 0`, da im Sammlungspreis enthalten.
- **`estimated_value`**: Geschätzter Marktwert pro Figur — Quelle für den Bestandswert.
- **Cashflow-Gewinn** = Σ Verkäufe − Σ Sammlungen − Σ Standalone-Käufe − Σ Extras − Σ globale Ausgaben.
- **Bestandswert** = Σ über in_stock Figuren von max(estimated_value, sale_price als Wunschpreis, purchase_price für Standalone).

## Datenmodell
- `minifigures`: serial_number, name, theme, condition, purchase_price, purchase_date, purchase_platform, **estimated_value**, sale_price, sale_date, sale_platform, status (in_stock|sold|gallery), notes, images[], extras[{label, amount}], collection_id, is_draft.
- `collections`: name, description, image, purchase_price, purchase_date, purchase_platform.
- `expenses`: description, amount, date.

## What's been implemented
### 2026-05-22 — Cashflow ohne Anteile + Bestand-Refresh (latest)
- ✅ Sammlung-Anteilslogik komplett entfernt — Sammlungspreis bleibt 100% bei der Sammlung.
- ✅ Neues Feld `estimated_value` im Formular (Sektion "Bestandswert-Schätzung").
- ✅ Bestandswert mit Fallback-Logik: `estimated_value > sale_price (Wunschpreis) > purchase_price (Standalone)`.
- ✅ Inventory-KPIs (Im Bestand, Bestandswert, Verkauft, Galerie) refreshen bei jedem Fetch.
- ✅ Sales-Tab zeigt nur noch Verkaufspreis (kein irreführender per-Figur-Profit für Collection-Figuren).
- ✅ Sales-KPIs aus Summary: Anzahl · Umsatz · Ausgaben (alle) · Cashflow-Gewinn · Bestandswert.
- ✅ Best-Sellers sortiert nach Revenue (nicht Profit), `profit=null` für Collection-Figuren.
- ✅ Inventory-Zeilen zeigen "Sammlung: inkl." statt allokierter Kosten.
- ✅ Backend-Tests: 34/34 grün.

### 2026-05-21 ←
- ✅ Backend CRUD: `/api/minifigures`, `/api/collections`, `/api/expenses`.
- ✅ Image upload via Emergent Object Storage.
- ✅ Extra-expenses model.
- ✅ Dashboard, Inventory, Form, Detail, Sales, Analytics, Collections, Expenses, Reports, Drafts, Gallery pages.
- ✅ German UI translation (i18n.js).
- ✅ Responsive layout.
- ✅ Swiss/Industrial design.
- ✅ Date-range filtering.
- ✅ PDF & PNG export of Reports.
- ✅ ConfirmDialog for delete.
- ✅ Draft / Gallery status tracking.

## Prioritized Backlog
### P1
- Vergleichs-Modus (this month vs last month) KPI-Delta.
- CSV import/export of inventory & sales.
- Multiple photos per figure + lightbox.
### P2
- Dark/Light mode toggle.
- Automated monthly reports via email (Resend).
- Bulk-edit (mark multiple as sold).
- Cashflow line chart.
### P3
- BrickLink market price suggestion.
- Free-form tags/categories.
- Reminders for unsold figures > 90 days.
- Multi-user / cloud sync.

## Minor Backend Cleanups (non-blocking)
- Legacy field `cost_of_sold` still in response (now only counts standalone sold figs).
- `standalone_costs`/`extras_costs` return int 0 instead of float 0.0 when no data (cosmetic).
- `best-sellers` non-deterministic when sale_price ties (add secondary sort key).
- min_price filter inconsistent for collection figures (always pass since purchase_price=0).

## Health Check
- ✅ Cashflow math verified (34/34 backend tests).
- ✅ Bestandswert refresht bei jedem Mount + nach jeder CRUD-Aktion in Inventory.
- ✅ Sammlungspreis bleibt pauschal, keine Aufteilung auf Figuren.
- 🟢 No mocked APIs.
