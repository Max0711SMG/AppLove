"""Backend tests for Lego Minifigure Tracker - Cashflow-Logik (Iteration 4).

Covers:
- /api/analytics/summary cashflow logic:
    cashflow_profit = revenue - (collection_costs + standalone_costs + extras_costs + global_expenses)
- /api/analytics/timeseries cashflow per period
- /api/analytics/by-theme, by-platform, best-sellers (no regression)
- CRUD: collections, minifigures, expenses
- Date-range filtering across all 4 cash-out components
- Edge cases: standalone vs collection figures, extras, drafts excluded

Test data is created in an isolated future window (2029) so it never collides
with existing/production data. All TEST_ items are deleted in teardown.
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

# Isolated test window — far in the future so date-range filter excludes prod data
TEST_START = "2029-01-01"
TEST_END = "2029-12-31"


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session", autouse=True)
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


# ============================================================
# Health
# ============================================================
def test_root(session):
    r = session.get(f"{API}/", timeout=20)
    assert r.status_code == 200
    body = r.json()
    assert "message" in body
    assert body.get("version") == "2.0"


# ============================================================
# CRUD: Minifigures
# ============================================================
class TestMinifiguresCRUD:
    def test_create_in_stock(self, session):
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_SN_INSTOCK",
            "name": "TEST Stormtrooper",
            "theme": "Star Wars",
            "purchase_price": 5.5,
            "purchase_date": "2029-01-15",
            "status": "in_stock",
        }, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["serial_number"] == "TEST_SN_INSTOCK"
        assert d["status"] == "in_stock"
        assert d["is_draft"] is False
        assert d["profit"] is None
        CREATED_FIGS.append(d["id"])

    def test_create_sold_profit(self, session):
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_SN_SOLD",
            "name": "TEST Batman",
            "purchase_price": 4.0,
            "sale_price": 12.5,
            "sale_date": "2029-02-15",
            "status": "sold",
        }, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["status"] == "sold"
        assert d["profit"] == 8.5
        CREATED_FIGS.append(d["id"])

    def test_reject_old_draft_status(self, session):
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_BAD",
            "name": "x",
            "status": "draft",
        }, timeout=20)
        assert r.status_code == 422

    def test_get_404(self, session):
        assert session.get(f"{API}/minifigures/nope-xyz", timeout=20).status_code == 404

    def test_update_persists(self, session):
        fid = CREATED_FIGS[0]
        r = session.put(f"{API}/minifigures/{fid}", json={"notes": "updated"}, timeout=20)
        assert r.status_code == 200
        assert r.json()["notes"] == "updated"
        # verify persistence via GET
        assert session.get(f"{API}/minifigures/{fid}", timeout=20).json()["notes"] == "updated"


# ============================================================
# CRUD: Collections
# ============================================================
class TestCollectionsCRUD:
    def test_create_collection(self, session):
        r = session.post(f"{API}/collections", json={
            "name": "TEST_COL_BASE",
            "purchase_price": 60.0,
            "purchase_date": "2029-01-10",
            "purchase_platform": "eBay",
        }, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["purchase_price"] == 60.0
        CREATED_COLS.append(d["id"])

    def test_list_collections_enriched(self, session):
        r = session.get(f"{API}/collections", timeout=20)
        assert r.status_code == 200
        for c in r.json():
            for k in ("purchase_price", "figure_count", "in_stock_count",
                      "sold_count", "gallery_count", "revenue", "profit"):
                assert k in c

    def test_update_collection_persists(self, session):
        cid = CREATED_COLS[0]
        r = session.put(f"{API}/collections/{cid}", json={"purchase_price": 80.0}, timeout=20)
        assert r.status_code == 200
        assert session.get(f"{API}/collections/{cid}", timeout=20).json()["purchase_price"] == 80.0

    def test_delete_collection_detaches_figures(self, session):
        rc = session.post(f"{API}/collections", json={"name": "TEST_COL_DEL", "purchase_price": 10.0}, timeout=20)
        cid = rc.json()["id"]
        rf = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_DETACH", "name": "DetachMe",
            "purchase_price": 0.0, "status": "in_stock", "collection_id": cid,
        }, timeout=20)
        fid = rf.json()["id"]
        CREATED_FIGS.append(fid)
        assert session.delete(f"{API}/collections/{cid}", timeout=20).status_code == 200
        assert session.get(f"{API}/minifigures/{fid}", timeout=20).json()["collection_id"] is None


# ============================================================
# CRUD: Expenses
# ============================================================
class TestExpensesCRUD:
    def test_create_expense(self, session):
        r = session.post(f"{API}/expenses", json={
            "label": "TEST_EXP_Versand", "amount": 12.5, "date": "2029-03-01",
        }, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["amount"] == 12.5
        CREATED_EXP.append(d["id"])

    def test_update_expense_persists(self, session):
        eid = CREATED_EXP[0]
        r = session.put(f"{API}/expenses/{eid}", json={"amount": 25.0}, timeout=20)
        assert r.status_code == 200
        items = session.get(f"{API}/expenses", timeout=20).json()
        match = next((e for e in items if e["id"] == eid), None)
        assert match and match["amount"] == 25.0

    def test_delete_expense_persists(self, session):
        r = session.post(f"{API}/expenses", json={
            "label": "TEST_EXP_DEL", "amount": 1.0, "date": "2029-03-02"
        }, timeout=20)
        eid = r.json()["id"]
        assert session.delete(f"{API}/expenses/{eid}", timeout=20).status_code == 200
        items = session.get(f"{API}/expenses", timeout=20).json()
        assert all(e["id"] != eid for e in items)


# ============================================================
# CASHFLOW LOGIC — main story
# ============================================================
class TestCashflowScenario:
    """User's exact scenario:
    Collection 100€ + Expense 10€ + 1 figure sold for 120€ (+ 1 in_stock) → profit = 10€
    All entries placed in isolated 2029 window so date range can be used to isolate.
    """
    col_id = None
    fig_sold_id = None
    fig_stock_id = None
    exp_id = None

    def test_a_seed_scenario(self, session):
        # Collection 100€
        r = session.post(f"{API}/collections", json={
            "name": "TEST_CASHFLOW_COL",
            "purchase_price": 100.0,
            "purchase_date": "2029-06-01",
        }, timeout=20)
        assert r.status_code == 200, r.text
        TestCashflowScenario.col_id = r.json()["id"]
        CREATED_COLS.append(TestCashflowScenario.col_id)

        # Figure sold 120€ (in collection)
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_CF_SOLD",
            "name": "TEST Clonetrooper",
            "purchase_price": 0.0,
            "sale_price": 120.0,
            "sale_date": "2029-06-15",
            "status": "sold",
            "collection_id": TestCashflowScenario.col_id,
        }, timeout=20)
        assert r.status_code == 200, r.text
        TestCashflowScenario.fig_sold_id = r.json()["id"]
        CREATED_FIGS.append(TestCashflowScenario.fig_sold_id)

        # Figure in_stock (also in collection)
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_CF_STOCK",
            "name": "TEST Clone",
            "purchase_price": 0.0,
            "status": "in_stock",
            "collection_id": TestCashflowScenario.col_id,
        }, timeout=20)
        assert r.status_code == 200, r.text
        TestCashflowScenario.fig_stock_id = r.json()["id"]
        CREATED_FIGS.append(TestCashflowScenario.fig_stock_id)

        # Expense 10€
        r = session.post(f"{API}/expenses", json={
            "label": "TEST_CF_EXP", "amount": 10.0, "date": "2029-06-10",
        }, timeout=20)
        assert r.status_code == 200, r.text
        TestCashflowScenario.exp_id = r.json()["id"]
        CREATED_EXP.append(TestCashflowScenario.exp_id)

    def test_b_summary_cashflow_profit_10(self, session):
        """Range-restricted summary for 2029 window: profit must equal exactly 10€."""
        r = session.get(f"{API}/analytics/summary",
                        params={"start_date": "2029-06-01", "end_date": "2029-06-30"}, timeout=20)
        assert r.status_code == 200
        d = r.json()
        # required new fields
        for k in ["revenue", "collection_costs", "standalone_costs", "extras_costs",
                  "global_expenses", "total_outflow", "cashflow_profit", "stock_value", "roi"]:
            assert k in d, f"missing field {k}"
        assert d["revenue"] == 120.0
        assert d["collection_costs"] == 100.0
        assert d["standalone_costs"] == 0
        assert d["extras_costs"] == 0
        assert d["global_expenses"] == 10.0
        assert d["total_outflow"] == 110.0
        assert d["cashflow_profit"] == 10.0
        # backward-compat aliases
        assert d["profit"] == 10.0
        assert d["net_profit"] == 10.0
        # roi = 10 / 110 * 100 = 9.09
        assert round(d["roi"], 2) == 9.09

    def test_c_stock_value_uses_fallback(self, session):
        """New logic: stock_value uses fallback (estimated_value > sale_price > purchase_price
        for standalone). Our in_stock fig is in a collection, has no estimated_value, no
        sale_price, and purchase_price 0 → contributes exactly 0 to stock_value.
        Sanity: summary must respond and stock_value must be a number >= 0."""
        r = session.get(f"{API}/analytics/summary", timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert isinstance(d["stock_value"], (int, float))
        assert d["stock_value"] >= 0.0


class TestCashflowEdgeCases:
    def test_standalone_figure_counted_in_standalone_costs(self, session):
        # Standalone figure (no collection_id) purchased 25€ in isolated month
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_STANDALONE",
            "name": "TEST Standalone",
            "purchase_price": 25.0,
            "purchase_date": "2029-07-05",
            "status": "in_stock",
        }, timeout=20)
        assert r.status_code == 200, r.text
        CREATED_FIGS.append(r.json()["id"])

        s = session.get(f"{API}/analytics/summary",
                        params={"start_date": "2029-07-01", "end_date": "2029-07-31"}, timeout=20).json()
        assert s["standalone_costs"] == 25.0
        assert s["collection_costs"] == 0
        assert s["revenue"] == 0
        # No revenue, only outflow ⇒ cashflow_profit negative
        assert s["cashflow_profit"] == -25.0
        assert s["total_outflow"] == 25.0

    def test_extras_counted_in_extras_costs(self, session):
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_EXTRAS",
            "name": "TEST Extras",
            "purchase_price": 0.0,
            "purchase_date": "2029-08-05",
            "status": "in_stock",
            "extras": [{"label": "Versand", "amount": 7.5}, {"label": "Reinigung", "amount": 2.5}],
        }, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        CREATED_FIGS.append(d["id"])
        assert d["extras_total"] == 10.0

        s = session.get(f"{API}/analytics/summary",
                        params={"start_date": "2029-08-01", "end_date": "2029-08-31"}, timeout=20).json()
        assert s["extras_costs"] == 10.0
        assert s["standalone_costs"] == 0.0  # purchase_price 0
        assert s["cashflow_profit"] == -10.0

    def test_drafts_excluded_from_cashflow(self, session):
        # Create a draft sold figure with sale_price 999 — must NOT appear in revenue
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_DRAFT_SOLD",
            "name": "TEST Draft",
            "purchase_price": 0.0,
            "sale_price": 999.0,
            "sale_date": "2029-09-10",
            "status": "sold",
            "is_draft": True,
        }, timeout=20)
        assert r.status_code == 200, r.text
        CREATED_FIGS.append(r.json()["id"])

        s = session.get(f"{API}/analytics/summary",
                        params={"start_date": "2029-09-01", "end_date": "2029-09-30"}, timeout=20).json()
        assert s["revenue"] == 0, f"Draft sale leaked into revenue: {s['revenue']}"

    def test_date_range_filters_all_four_components(self, session):
        # Window with NO data: outside any of our seeded months
        s = session.get(f"{API}/analytics/summary",
                        params={"start_date": "2029-11-01", "end_date": "2029-11-30"}, timeout=20).json()
        assert s["revenue"] == 0
        assert s["collection_costs"] == 0
        assert s["standalone_costs"] == 0
        assert s["extras_costs"] == 0
        assert s["global_expenses"] == 0
        assert s["total_outflow"] == 0
        assert s["cashflow_profit"] == 0


# ============================================================
# Timeseries / by-theme / by-platform / best-sellers (no regression)
# ============================================================
class TestAnalyticsRegression:
    def test_timeseries_per_period_profit_eq_revenue_minus_cost(self, session):
        r = session.get(f"{API}/analytics/timeseries",
                        params={"start_date": "2029-06-01", "end_date": "2029-06-30",
                                "granularity": "month"}, timeout=20)
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        row = next((x for x in data if x["period"] == "2029-06"), None)
        assert row is not None, f"2029-06 missing from {data}"
        # In 2029-06: revenue=120, costs = 100 (collection) + 10 (expense) = 110, profit = 10
        assert row["revenue"] == 120.0
        assert row["cost"] == 110.0
        assert row["profit"] == 10.0
        assert row["count"] == 1

    def test_timeseries_day_granularity(self, session):
        r = session.get(f"{API}/analytics/timeseries",
                        params={"start_date": "2029-06-01", "end_date": "2029-06-30",
                                "granularity": "day"}, timeout=20)
        assert r.status_code == 200
        data = r.json()
        # at least one date row in YYYY-MM-DD format
        assert any(len(x["period"]) == 10 for x in data)

    def test_by_theme_endpoint(self, session):
        r = session.get(f"{API}/analytics/by-theme",
                        params={"start_date": "2029-01-01", "end_date": "2029-12-31"}, timeout=20)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_by_platform_endpoint(self, session):
        r = session.get(f"{API}/analytics/by-platform",
                        params={"start_date": "2029-01-01", "end_date": "2029-12-31"}, timeout=20)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_best_sellers_endpoint(self, session):
        r = session.get(f"{API}/analytics/best-sellers",
                        params={"start_date": "2029-01-01", "end_date": "2029-12-31"}, timeout=20)
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list)
        # Should include our TEST_CF_SOLD figure (collection sold fig)
        match = next((x for x in data if x.get("serial_number") == "TEST_CF_SOLD"), None)
        assert match is not None
        # New logic: collection-figure profit is null (gewinn entsteht auf Sammlungsebene)
        assert match["profit"] is None
        assert match["from_collection"] is True
        assert match["revenue"] == 120.0


# ============================================================
# Themes endpoint
# ============================================================
def test_themes(session):
    r = session.get(f"{API}/themes", timeout=20)
    assert r.status_code == 200
    assert isinstance(r.json(), list)
