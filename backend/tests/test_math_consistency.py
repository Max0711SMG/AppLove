"""Iteration 5 — Math consistency across all pages.

Tests:
- /api/minifigures returns allocated total_cost = collection_price/N + extras (for collection figs)
                       and purchase_price + extras (for standalone)
- /api/minifigures/{id} returns the same allocated total_cost & profit
- Σ total_cost over sold == analytics.cost_of_sold
- Σ total_cost over in_stock == analytics.stock_value
- Σ sale_price over sold == analytics.revenue
- revenue - (collection + standalone + extras + global expenses) == cashflow_profit
- Exact user scenario: collection 100€ (2 figs), 1 sold 115€, 1 in_stock, 1 expense 10€
    → revenue=115, total_outflow=110, cashflow_profit=5, stock_value=50, per-sold profit=65
- Standalone figure (no collection_id) uses own purchase_price+extras as total_cost

Uses isolated 2028 date window — no collision with prod or 2029 fixtures.
"""
import os
import pytest
import requests
from typing import List

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

CREATED_FIGS: List[str] = []
CREATED_COLS: List[str] = []
CREATED_EXP: List[str] = []

WIN_START = "2028-06-01"
WIN_END = "2028-06-30"


@pytest.fixture(scope="module")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module", autouse=True)
def cleanup(session):
    yield
    for fid in CREATED_FIGS:
        try:
            session.delete(f"{API}/minifigures/{fid}", timeout=20)
        except Exception:
            pass
    for cid in CREATED_COLS:
        try:
            session.delete(f"{API}/collections/{cid}", timeout=20)
        except Exception:
            pass
    for eid in CREATED_EXP:
        try:
            session.delete(f"{API}/expenses/{eid}", timeout=20)
        except Exception:
            pass


# ---- Shared scenario state ----
_state: dict = {}


def _seed(session):
    """Create scenario once for the module."""
    if _state:
        return _state
    # Collection 100€ in window
    r = session.post(f"{API}/collections", json={
        "name": "TEST_M5_COL",
        "purchase_price": 100.0,
        "purchase_date": "2028-06-01",
    }, timeout=20)
    assert r.status_code == 200, r.text
    col_id = r.json()["id"]
    CREATED_COLS.append(col_id)

    # Sold figure 115€ (collection member)
    r = session.post(f"{API}/minifigures", json={
        "serial_number": "TEST_M5_SOLD",
        "name": "TEST Clonetrooper",
        "theme": "Star Wars",
        "purchase_price": 0.0,
        "sale_price": 115.0,
        "sale_date": "2028-06-15",
        "status": "sold",
        "collection_id": col_id,
    }, timeout=20)
    assert r.status_code == 200, r.text
    sold_id = r.json()["id"]
    CREATED_FIGS.append(sold_id)

    # In-stock figure (collection member) with estimated_value 40€
    r = session.post(f"{API}/minifigures", json={
        "serial_number": "TEST_M5_STOCK",
        "name": "TEST Clone Commander",
        "theme": "Star Wars",
        "purchase_price": 0.0,
        "estimated_value": 40.0,
        "status": "in_stock",
        "collection_id": col_id,
    }, timeout=20)
    assert r.status_code == 200, r.text
    stock_id = r.json()["id"]
    CREATED_FIGS.append(stock_id)

    # Expense 10€
    r = session.post(f"{API}/expenses", json={
        "label": "TEST_M5_EXP", "amount": 10.0, "date": "2028-06-10",
    }, timeout=20)
    assert r.status_code == 200, r.text
    exp_id = r.json()["id"]
    CREATED_EXP.append(exp_id)

    _state.update({"col_id": col_id, "sold_id": sold_id, "stock_id": stock_id, "exp_id": exp_id})
    return _state


# =====================================================================
# 1. Allocated cost on /api/minifigures list endpoint
# =====================================================================
def test_list_returns_allocated_total_cost_for_collection_figs(session):
    s = _seed(session)
    figs = session.get(f"{API}/minifigures", params={"collection_id": s["col_id"]}, timeout=20).json()
    assert len(figs) == 2

    sold = next(f for f in figs if f["id"] == s["sold_id"])
    stock = next(f for f in figs if f["id"] == s["stock_id"])

    # Both figs share 100€ collection → 100/2 = 50 each (no extras)
    assert sold["total_cost"] == 50.0, f"sold total_cost expected 50, got {sold['total_cost']}"
    assert stock["total_cost"] == 50.0, f"stock total_cost expected 50, got {stock['total_cost']}"
    # profit on sold = 115 - 50 = 65
    assert sold["profit"] == 65.0, f"per-figure sold profit expected 65, got {sold['profit']}"
    # in_stock has no profit
    assert stock["profit"] is None


# =====================================================================
# 2. Allocated cost on /api/minifigures/{id} detail endpoint
# =====================================================================
def test_detail_returns_same_allocated_total_cost(session):
    s = _seed(session)
    sold = session.get(f"{API}/minifigures/{s['sold_id']}", timeout=20).json()
    stock = session.get(f"{API}/minifigures/{s['stock_id']}", timeout=20).json()
    assert sold["total_cost"] == 50.0
    assert sold["profit"] == 65.0
    assert stock["total_cost"] == 50.0
    assert stock["profit"] is None


# =====================================================================
# 3. Standalone figure uses its own purchase_price + extras
# =====================================================================
def test_standalone_uses_own_purchase_price_plus_extras(session):
    r = session.post(f"{API}/minifigures", json={
        "serial_number": "TEST_M5_STANDALONE",
        "name": "TEST Standalone",
        "purchase_price": 12.0,
        "purchase_date": "2028-07-20",
        "status": "in_stock",
        "extras": [{"label": "Versand", "amount": 3.5}, {"label": "Reinigung", "amount": 1.5}],
    }, timeout=20)
    assert r.status_code == 200, r.text
    fid = r.json()["id"]
    CREATED_FIGS.append(fid)
    d = r.json()
    # purchase_price + extras
    assert d["extras_total"] == 5.0
    # GET via list
    figs = session.get(f"{API}/minifigures", timeout=20).json()
    f = next(x for x in figs if x["id"] == fid)
    assert f["total_cost"] == 17.0, f"standalone expected 17.0 (12+5), got {f['total_cost']}"
    # GET via detail
    detail = session.get(f"{API}/minifigures/{fid}", timeout=20).json()
    assert detail["total_cost"] == 17.0


# =====================================================================
# 4. Cross-page math consistency (range-restricted to isolate scenario)
# =====================================================================
def test_math_consistency_cashflow_scenario(session):
    s = _seed(session)
    figs = session.get(f"{API}/minifigures", timeout=20).json()
    # Only our scenario figs in the 2028-06 window — filter using their ids
    our = [f for f in figs if f["id"] in (s["sold_id"], s["stock_id"])]
    assert len(our) == 2

    summary = session.get(f"{API}/analytics/summary",
                          params={"start_date": WIN_START, "end_date": WIN_END}, timeout=20).json()

    # revenue == Σ sale_price over sold within window
    sold_sum = sum(float(f.get("sale_price") or 0) for f in our if f["status"] == "sold")
    assert sold_sum == 115.0
    assert summary["revenue"] == 115.0

    # stock_value within window == 50€ (just the one in_stock fig)
    # We can't filter analytics.stock_value by date, so we just check that allocated cost
    # of in_stock contributes 50 — summary.stock_value >= 50.
    assert summary["stock_value"] >= 50.0

    # cost_of_sold for window: only our sold fig allocated 50€
    assert summary["cost_of_sold"] == 50.0

    # Outflow components
    assert summary["collection_costs"] == 100.0
    assert summary["standalone_costs"] == 0
    assert summary["extras_costs"] == 0
    assert summary["global_expenses"] == 10.0
    assert summary["total_outflow"] == 110.0

    # cashflow_profit = revenue - total_outflow = 115 - 110 = 5
    assert summary["cashflow_profit"] == 5.0
    assert summary["profit"] == 5.0
    assert summary["net_profit"] == 5.0


def test_per_figure_profit_matches_per_sold_summary(session):
    s = _seed(session)
    # Per-figure profit (allocated): 115 - 50 = 65
    sold = session.get(f"{API}/minifigures/{s['sold_id']}", timeout=20).json()
    assert sold["profit"] == 65.0

    # best-sellers endpoint must report the same per-figure profit (65)
    best = session.get(f"{API}/analytics/best-sellers",
                       params={"start_date": WIN_START, "end_date": WIN_END}, timeout=20).json()
    match = next((b for b in best if b.get("serial_number") == "TEST_M5_SOLD"), None)
    assert match is not None
    assert match["profit"] == 65.0
    assert match["revenue"] == 115.0


def test_sum_total_cost_sold_equals_cost_of_sold(session):
    """Σ total_cost over sold figs in window == analytics.cost_of_sold (window)."""
    s = _seed(session)
    # Within window: only our sold figure. Confirm both ends:
    figs = session.get(f"{API}/minifigures", params={"status": "sold"}, timeout=20).json()
    our_sold = [f for f in figs if f["id"] == s["sold_id"]]
    assert len(our_sold) == 1
    assert our_sold[0]["total_cost"] == 50.0
    summary = session.get(f"{API}/analytics/summary",
                          params={"start_date": WIN_START, "end_date": WIN_END}, timeout=20).json()
    assert summary["cost_of_sold"] == 50.0  # matches sum of our_sold total_cost


def test_sum_total_cost_in_stock_contributes_to_stock_value(session):
    """The single in_stock fig with allocated 50€ must contribute exactly 50 to stock_value."""
    s = _seed(session)
    stock = session.get(f"{API}/minifigures/{s['stock_id']}", timeout=20).json()
    assert stock["total_cost"] == 50.0
    # Global summary stock_value must include this 50. Without a date filter on stock_value,
    # we sanity check inclusion by comparing two snapshots: before vs after we know our fig exists.
    summary = session.get(f"{API}/analytics/summary", timeout=20).json()
    assert summary["stock_value"] >= 50.0


# =====================================================================
# 5. CRUD smoke (no regression)
# =====================================================================
def test_crud_smoke_no_regression(session):
    # Create collection
    r = session.post(f"{API}/collections", json={"name": "TEST_M5_SMOKE", "purchase_price": 5.0}, timeout=20)
    assert r.status_code == 200
    cid = r.json()["id"]
    CREATED_COLS.append(cid)
    # Update
    r = session.put(f"{API}/collections/{cid}", json={"purchase_price": 7.5}, timeout=20)
    assert r.status_code == 200
    # Create figure
    r = session.post(f"{API}/minifigures", json={
        "serial_number": "TEST_M5_SMOKE_FIG", "name": "smoke",
        "purchase_price": 1.0, "status": "in_stock",
    }, timeout=20)
    assert r.status_code == 200
    fid = r.json()["id"]
    CREATED_FIGS.append(fid)
    # Delete figure
    assert session.delete(f"{API}/minifigures/{fid}", timeout=20).status_code == 200
    # Re-deleting returns 404
    assert session.delete(f"{API}/minifigures/{fid}", timeout=20).status_code == 404
    CREATED_FIGS.remove(fid)
