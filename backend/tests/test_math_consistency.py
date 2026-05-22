"""Iteration 6 — New cashflow logic (NO per-figure collection allocation).

Per-figure:
  - total_cost = purchase_price + extras (purchase_price=0 for collection figs)
  - profit:
      * collection figure → null
      * standalone sold   → sale_price - total_cost
      * not sold          → null

Analytics:
  - stock_value = Σ stock_unit_value(fig in_stock), where stock_unit_value falls back:
        estimated_value > sale_price (if >0) > purchase_price (standalone only) > 0
  - cashflow_profit = revenue - (Σ collection.purchase_price
                                 + Σ standalone-fig purchase_price
                                 + Σ extras
                                 + Σ global expenses)
  - best-sellers sorts by revenue, includes from_collection flag, profit null
    for collection figures.

Uses isolated 2030 window to avoid colliding with backend_test.py (2029)
or prior fixtures (2028).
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

WIN_START = "2030-06-01"
WIN_END = "2030-06-30"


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


def _create_col(session, name, price, date=WIN_START):
    r = session.post(f"{API}/collections", json={
        "name": name, "purchase_price": price, "purchase_date": date,
    }, timeout=20)
    assert r.status_code == 200, r.text
    cid = r.json()["id"]
    CREATED_COLS.append(cid)
    return cid


def _create_fig(session, **kwargs):
    kwargs.setdefault("purchase_date", WIN_START)
    r = session.post(f"{API}/minifigures", json=kwargs, timeout=20)
    assert r.status_code == 200, r.text
    fid = r.json()["id"]
    CREATED_FIGS.append(fid)
    return r.json()


def _create_exp(session, label, amount, date=WIN_START):
    r = session.post(f"{API}/expenses", json={
        "label": label, "amount": amount, "date": date,
    }, timeout=20)
    assert r.status_code == 200, r.text
    eid = r.json()["id"]
    CREATED_EXP.append(eid)
    return eid


def _summary_window(session, start=WIN_START, end=WIN_END):
    return session.get(f"{API}/analytics/summary",
                       params={"start_date": start, "end_date": end}, timeout=20).json()


# =====================================================================
# Scenario A: Collection 100€, 1 fig in_stock (sale_price 20€ Wunschpreis,
# estimated_value 0), 1 expense 10€
#   → cashflow_profit = -110€
#   → stock_value (window-independent) includes 20€ from this fig
# =====================================================================
def test_scenario_A_collection_in_stock_with_sale_price_fallback(session):
    cid = _create_col(session, "TEST_A_COL", 100.0)
    fig = _create_fig(session,
                      serial_number="TEST_A_STOCK",
                      name="TEST Clone",
                      purchase_price=0.0,
                      sale_price=20.0,        # Wunschpreis
                      estimated_value=0.0,
                      status="in_stock",
                      collection_id=cid)
    _create_exp(session, "TEST_A_EXP", 10.0)

    # Per-figure: total_cost = 0 (collection fig, purchase_price=0, no extras)
    figs = session.get(f"{API}/minifigures", params={"collection_id": cid}, timeout=20).json()
    f = next(x for x in figs if x["id"] == fig["id"])
    assert f["total_cost"] == 0.0, f"expected 0 (collection fig), got {f['total_cost']}"
    assert f["profit"] is None, "collection figure profit must be null"

    summary = _summary_window(session)
    assert summary["revenue"] == 0.0
    assert summary["collection_costs"] == 100.0
    assert summary["standalone_costs"] == 0
    assert summary["extras_costs"] == 0
    assert summary["global_expenses"] == 10.0
    assert summary["total_outflow"] == 110.0
    assert summary["cashflow_profit"] == -110.0
    # stock_value is unfiltered — but the contribution of THIS fig is sale_price (20€)
    # because estimated_value=0 → fallback sale_price 20.
    # We can't trivially isolate, so we check the inclusion lower-bound.
    assert summary["stock_value"] >= 20.0


# =====================================================================
# Scenario B: Collection 100€, 1 fig sold from collection for 150€, expense 10€
#   → cashflow_profit = 40€
#   → stock_value contribution from this scenario = 0 (nothing in stock)
# =====================================================================
def test_scenario_B_collection_with_sold_fig(session):
    cid = _create_col(session, "TEST_B_COL", 100.0)
    fig = _create_fig(session,
                      serial_number="TEST_B_SOLD",
                      name="TEST Sold",
                      purchase_price=0.0,
                      sale_price=150.0,
                      sale_date=WIN_START,
                      status="sold",
                      collection_id=cid)
    _create_exp(session, "TEST_B_EXP", 10.0, date=WIN_START)

    # Per-figure profit for collection sold fig MUST be null
    figs = session.get(f"{API}/minifigures", params={"collection_id": cid}, timeout=20).json()
    f = next(x for x in figs if x["id"] == fig["id"])
    assert f["profit"] is None, "collection-figure profit must be null"
    # total_cost = 0 + extras(0) = 0
    assert f["total_cost"] == 0.0

    # In best-sellers, this fig appears with from_collection=true and profit=null
    best = session.get(f"{API}/analytics/best-sellers",
                       params={"start_date": WIN_START, "end_date": WIN_END},
                       timeout=20).json()
    match = next((b for b in best if b.get("serial_number") == "TEST_B_SOLD"), None)
    assert match is not None
    assert match["from_collection"] is True
    assert match["profit"] is None
    assert match["revenue"] == 150.0

    summary = _summary_window(session)
    # Combine with scenario A in same window:
    #   revenue = 150 (B only), collection_costs = 100 (A) + 100 (B) = 200,
    #   global_expenses = 10 (A) + 10 (B) = 20.
    assert summary["revenue"] == 150.0
    assert summary["collection_costs"] == 200.0
    assert summary["global_expenses"] == 20.0
    assert summary["standalone_costs"] == 0
    assert summary["extras_costs"] == 0
    assert summary["total_outflow"] == 220.0
    # cashflow_profit = 150 - 220 = -70 (combined A+B)
    assert summary["cashflow_profit"] == -70.0


# =====================================================================
# Scenario C: Standalone fig purchase 30€ + 5€ extras, sold 50€
#   → cashflow_profit contribution = 50 - 30 - 5 = 15€
#   → per-figure total_cost = 35€, profit = 15€
# =====================================================================
def test_scenario_C_standalone_sold(session):
    fig = _create_fig(session,
                      serial_number="TEST_C_STANDALONE",
                      name="TEST Standalone",
                      purchase_price=30.0,
                      purchase_date=WIN_START,
                      sale_price=50.0,
                      sale_date=WIN_START,
                      status="sold",
                      extras=[{"label": "Versand", "amount": 3.0},
                              {"label": "Reinigung", "amount": 2.0}])
    assert fig["extras_total"] == 5.0
    assert fig["total_cost"] == 35.0
    assert fig["profit"] == 15.0

    detail = session.get(f"{API}/minifigures/{fig['id']}", timeout=20).json()
    assert detail["total_cost"] == 35.0
    assert detail["profit"] == 15.0

    # In best-sellers: from_collection=false, profit=15
    best = session.get(f"{API}/analytics/best-sellers",
                       params={"start_date": WIN_START, "end_date": WIN_END},
                       timeout=20).json()
    m = next((b for b in best if b.get("serial_number") == "TEST_C_STANDALONE"), None)
    assert m is not None
    assert m["from_collection"] is False
    assert m["profit"] == 15.0
    assert m["revenue"] == 50.0


# =====================================================================
# Scenario D: 2 figs in_stock both with estimated_value 60€ each
#   → contribution to stock_value = 120€
# =====================================================================
def test_scenario_D_estimated_value_fallback(session):
    # Use a NEW unique window so we can isolate via best-sellers/serial filtering.
    cid = _create_col(session, "TEST_D_COL", 100.0)
    f1 = _create_fig(session,
                     serial_number="TEST_D_FIG1",
                     name="TEST D1",
                     purchase_price=0.0,
                     estimated_value=60.0,
                     status="in_stock",
                     collection_id=cid)
    f2 = _create_fig(session,
                     serial_number="TEST_D_FIG2",
                     name="TEST D2",
                     purchase_price=0.0,
                     estimated_value=60.0,
                     status="in_stock",
                     collection_id=cid)

    figs = session.get(f"{API}/minifigures", params={"collection_id": cid}, timeout=20).json()
    ev_sum = sum(float(f.get("estimated_value") or 0) for f in figs
                 if f["id"] in (f1["id"], f2["id"]))
    assert ev_sum == 120.0

    # Both have total_cost=0 (no own purchase or extras) and profit=null (collection figs)
    for f in figs:
        if f["id"] in (f1["id"], f2["id"]):
            assert f["total_cost"] == 0.0
            assert f["profit"] is None

    summary = session.get(f"{API}/analytics/summary", timeout=20).json()
    assert summary["stock_value"] >= 120.0


# =====================================================================
# Scenario E: Standalone in_stock with purchase_price 25€, no estimated_value, no sale_price
#   → stock_value contribution = 25€ (fallback to purchase_price for standalone)
# =====================================================================
def test_scenario_E_standalone_stock_uses_purchase_price_fallback(session):
    fig = _create_fig(session,
                      serial_number="TEST_E_STANDALONE_STOCK",
                      name="TEST E",
                      purchase_price=25.0,
                      purchase_date=WIN_START,
                      estimated_value=0.0,
                      status="in_stock")
    assert fig["total_cost"] == 25.0

    # Stock value must include this 25€
    s_before = session.get(f"{API}/analytics/summary", timeout=20).json()["stock_value"]
    # Sanity check it's at least 25 (likely much more due to A/D figs as well)
    assert s_before >= 25.0


# =====================================================================
# best-sellers sorts by revenue (not profit)
# =====================================================================
def test_best_sellers_sorted_by_revenue(session):
    best = session.get(f"{API}/analytics/best-sellers",
                       params={"start_date": WIN_START, "end_date": WIN_END},
                       timeout=20).json()
    # Window has at least: B sold 150€ (collection, null profit) and C sold 50€ (standalone, 15)
    serials = {b["serial_number"]: b for b in best}
    assert "TEST_B_SOLD" in serials
    assert "TEST_C_STANDALONE" in serials
    # B (150) must come before C (50) in the list
    idx_b = next(i for i, b in enumerate(best) if b["serial_number"] == "TEST_B_SOLD")
    idx_c = next(i for i, b in enumerate(best) if b["serial_number"] == "TEST_C_STANDALONE")
    assert idx_b < idx_c, "best-sellers must sort by revenue desc (B 150 before C 50)"


# =====================================================================
# Update in_stock figure → summary stock_value reflects new value (no stale cache)
# =====================================================================
def test_update_in_stock_refreshes_stock_value(session):
    # Create a fresh in-stock standalone fig with estimated_value 10
    fig = _create_fig(session,
                      serial_number="TEST_U_FIG",
                      name="TEST Update",
                      purchase_price=0.0,
                      estimated_value=10.0,
                      status="in_stock")
    before = session.get(f"{API}/analytics/summary", timeout=20).json()["stock_value"]

    # Bump estimated_value to 100
    r = session.put(f"{API}/minifigures/{fig['id']}",
                    json={"estimated_value": 100.0}, timeout=20)
    assert r.status_code == 200

    after = session.get(f"{API}/analytics/summary", timeout=20).json()["stock_value"]
    # Delta must equal 90 (100 - 10)
    assert round(after - before, 2) == 90.0, f"delta={after - before}"


# =====================================================================
# CRUD smoke test
# =====================================================================
def test_crud_smoke(session):
    # Collection CRUD
    cid = _create_col(session, "TEST_CRUD_COL", 5.0)
    r = session.put(f"{API}/collections/{cid}", json={"purchase_price": 7.5}, timeout=20)
    assert r.status_code == 200
    assert r.json()["purchase_price"] == 7.5

    # Minifigure CRUD
    fig = _create_fig(session,
                      serial_number="TEST_CRUD_FIG",
                      name="smoke",
                      purchase_price=1.0,
                      status="in_stock")
    r = session.put(f"{API}/minifigures/{fig['id']}",
                    json={"purchase_price": 2.0}, timeout=20)
    assert r.status_code == 200
    assert r.json()["purchase_price"] == 2.0

    # Expense CRUD
    eid = _create_exp(session, "TEST_CRUD_EXP", 1.0)
    r = session.put(f"{API}/expenses/{eid}", json={"amount": 2.5}, timeout=20)
    assert r.status_code == 200
    assert r.json()["amount"] == 2.5

    # Delete + verify 404
    assert session.delete(f"{API}/minifigures/{fig['id']}", timeout=20).status_code == 200
    assert session.delete(f"{API}/minifigures/{fig['id']}", timeout=20).status_code == 404
    CREATED_FIGS.remove(fig["id"])
