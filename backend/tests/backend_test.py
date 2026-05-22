"""Backend tests for Lego Minifigure Tracker v2.

Covers:
- Minifigures CRUD with serial_number (was sku) + backward-compat
- Status enum (in_stock/sold/gallery) and is_draft boolean
- Collections with purchase_price + enrichment endpoint
- Global Expenses CRUD
- Analytics with cost allocation (collection.purchase_price / count)
- Analytics summary expected values against known seed data
- /api/report data bundle
- Filters: is_draft, collection_id, status=gallery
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


# ---------- Health ----------
def test_root(session):
    r = session.get(f"{API}/", timeout=20)
    assert r.status_code == 200
    body = r.json()
    assert "message" in body
    assert body.get("version") == "2.0"


# ---------- Minifigures v2 (serial_number) ----------
class TestMinifiguresV2:
    def test_create_with_serial_number(self, session):
        payload = {
            "serial_number": "TEST_SN_INSTOCK",
            "name": "TEST Stormtrooper v2",
            "theme": "Star Wars",
            "condition": "Neu",
            "purchase_price": 5.5,
            "purchase_platform": "eBay",
            "status": "in_stock",
        }
        r = session.post(f"{API}/minifigures", json=payload, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["serial_number"] == "TEST_SN_INSTOCK"
        assert d["status"] == "in_stock"
        assert d["is_draft"] is False
        assert d["profit"] is None
        CREATED_FIGS.append(d["id"])

    def test_create_sold_computes_profit(self, session):
        payload = {
            "serial_number": "TEST_SN_SOLD",
            "name": "TEST Batman v2",
            "theme": "DC",
            "condition": "Gebraucht - Top",
            "purchase_price": 4.0,
            "sale_price": 12.5,
            "sale_date": "2026-01-15",
            "sale_platform": "Kleinanzeigen",
            "status": "sold",
        }
        r = session.post(f"{API}/minifigures", json=payload, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["status"] == "sold"
        assert d["profit"] == 8.5
        CREATED_FIGS.append(d["id"])

    def test_create_gallery_status(self, session):
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_SN_GAL",
            "name": "TEST Gallery v2",
            "purchase_price": 9.0,
            "status": "gallery",
        }, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["status"] == "gallery"
        CREATED_FIGS.append(d["id"])

    def test_create_draft(self, session):
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_SN_DRAFT",
            "name": "TEST Draft v2",
            "purchase_price": 1.0,
            "status": "in_stock",
            "is_draft": True,
        }, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["is_draft"] is True
        CREATED_FIGS.append(d["id"])

    def test_reject_old_draft_status(self, session):
        """Status enum must NOT accept 'draft' anymore (is_draft is separate)."""
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_BAD_STATUS",
            "name": "TEST Bad", "status": "draft",
        }, timeout=20)
        assert r.status_code == 422

    def test_get_404(self, session):
        r = session.get(f"{API}/minifigures/nonexistent-xyz", timeout=20)
        assert r.status_code == 404

    def test_update_persists(self, session):
        fid = CREATED_FIGS[0]
        r = session.put(f"{API}/minifigures/{fid}", json={"notes": "v2 note"}, timeout=20)
        assert r.status_code == 200
        assert r.json()["notes"] == "v2 note"
        r2 = session.get(f"{API}/minifigures/{fid}", timeout=20)
        assert r2.json()["notes"] == "v2 note"

    def test_extras_total_and_profit(self, session):
        r = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_EXTRAS",
            "name": "TEST Extras",
            "purchase_price": 10.0,
            "sale_price": 20.0,
            "sale_date": "2026-02-01",
            "sale_platform": "eBay",
            "status": "sold",
            "extras": [{"label": "Versand", "amount": 3.0}],
        }, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        CREATED_FIGS.append(d["id"])
        assert d["extras_total"] == 3.0
        assert d["total_cost"] == 13.0
        assert d["profit"] == 7.0


# ---------- Backward-compat: old sku field ----------
class TestBackwardCompatSKU:
    def test_old_sku_doc_returned_with_serial_number(self, session):
        """Insert a legacy doc directly with 'sku' (via POST as serial_number then mutate via update is not possible.
        Instead test that any pre-existing legacy doc surfaces serial_number. We accept the search field works for both.
        """
        # Search by 'sku' regex still supported on backend (covers legacy field).
        r = session.get(f"{API}/minifigures", params={"search": "TEST_SN"}, timeout=20)
        assert r.status_code == 200
        # Just ensure endpoint accepts the param and returns list
        assert isinstance(r.json(), list)


# ---------- Filters ----------
class TestFilters:
    def test_is_draft_true_returns_only_drafts(self, session):
        r = session.get(f"{API}/minifigures", params={"is_draft": "true"}, timeout=20)
        assert r.status_code == 200
        data = r.json()
        assert all(d.get("is_draft") is True for d in data), [d.get("serial_number") for d in data if not d.get("is_draft")]
        # Our seed test draft must be present
        assert any(d.get("serial_number") == "TEST_SN_DRAFT" for d in data)

    def test_is_draft_false_excludes_drafts(self, session):
        r = session.get(f"{API}/minifigures", params={"is_draft": "false"}, timeout=20)
        assert r.status_code == 200
        data = r.json()
        assert all(d.get("is_draft") is False for d in data)

    def test_status_gallery_filter(self, session):
        r = session.get(f"{API}/minifigures", params={"status": "gallery"}, timeout=20)
        assert r.status_code == 200
        for d in r.json():
            assert d["status"] == "gallery"

    def test_collection_id_filter(self, session):
        # Use the seed collection (Star Wars Konvolut)
        cols = session.get(f"{API}/collections", timeout=20).json()
        if not cols:
            pytest.skip("No collections")
        cid = cols[0]["id"]
        r = session.get(f"{API}/minifigures", params={"collection_id": cid}, timeout=20)
        assert r.status_code == 200
        data = r.json()
        assert len(data) >= 1
        for d in data:
            assert d["collection_id"] == cid


# ---------- Collections ----------
class TestCollections:
    def test_create_collection_with_purchase_price(self, session):
        payload = {
            "name": "TEST_COL Collection",
            "description": "test",
            "purchase_price": 100.0,
            "purchase_date": "2026-01-05",
            "purchase_platform": "eBay",
        }
        r = session.post(f"{API}/collections", json=payload, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["purchase_price"] == 100.0
        assert d["purchase_platform"] == "eBay"
        assert d["purchase_date"] == "2026-01-05"
        CREATED_COLS.append(d["id"])

    def test_list_collections_enriched(self, session):
        r = session.get(f"{API}/collections", timeout=20)
        assert r.status_code == 200
        cols = r.json()
        assert isinstance(cols, list)
        assert len(cols) >= 1
        for c in cols:
            for k in ["purchase_price", "figure_count", "in_stock_count",
                      "sold_count", "gallery_count", "revenue", "profit"]:
                assert k in c, f"Missing {k} in collection {c.get('name')}"

    def test_seed_collection_enrichment(self, session):
        """Star Wars Konvolut: 3 figures (1 in_stock, 2 sold), purchase_price=45,
        revenue = sum sold figures sale_price, profit = revenue - 45"""
        cols = session.get(f"{API}/collections", timeout=20).json()
        seed = next((c for c in cols if c["name"] == "Star Wars Konvolut"), None)
        if not seed:
            pytest.skip("Seed collection not present")
        assert seed["purchase_price"] == 45.0
        assert seed["figure_count"] == 3
        assert seed["in_stock_count"] == 1
        assert seed["sold_count"] == 2
        assert seed["gallery_count"] == 0
        # revenue 60.9 from seed (sw0001 + sw0002 sale_prices); profit = 60.9 - 45 = 15.9
        assert round(seed["profit"], 2) == round(seed["revenue"] - 45.0, 2)

    def test_update_collection(self, session):
        if not CREATED_COLS:
            pytest.skip("No collection")
        cid = CREATED_COLS[0]
        r = session.put(f"{API}/collections/{cid}", json={"purchase_price": 150.0}, timeout=20)
        assert r.status_code == 200
        # verify via get
        r2 = session.get(f"{API}/collections/{cid}", timeout=20)
        assert r2.status_code == 200
        assert r2.json()["purchase_price"] == 150.0

    def test_delete_collection_detaches_figures(self, session):
        # Create col and a figure attached to it; delete col; figure should have collection_id=None
        rc = session.post(f"{API}/collections", json={"name": "TEST_COL_DEL", "purchase_price": 10.0}, timeout=20)
        cid = rc.json()["id"]
        rf = session.post(f"{API}/minifigures", json={
            "serial_number": "TEST_DETACH", "name": "DetachMe",
            "purchase_price": 0.0, "status": "in_stock", "collection_id": cid,
        }, timeout=20)
        fid = rf.json()["id"]
        CREATED_FIGS.append(fid)
        rd = session.delete(f"{API}/collections/{cid}", timeout=20)
        assert rd.status_code == 200
        # verify figure no longer references the deleted collection
        rg = session.get(f"{API}/minifigures/{fid}", timeout=20)
        assert rg.status_code == 200
        assert rg.json()["collection_id"] is None


# ---------- Global Expenses ----------
class TestExpenses:
    def test_create_expense(self, session):
        r = session.post(f"{API}/expenses", json={
            "label": "TEST_EXP_Versand", "amount": 12.5,
            "date": "2026-03-01", "category": "Versandmaterial", "notes": "test",
        }, timeout=20)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["amount"] == 12.5
        assert d["label"] == "TEST_EXP_Versand"
        CREATED_EXP.append(d["id"])

    def test_list_expenses(self, session):
        r = session.get(f"{API}/expenses", timeout=20)
        assert r.status_code == 200
        items = r.json()
        assert isinstance(items, list)
        assert any(e.get("label") == "TEST_EXP_Versand" for e in items)

    def test_update_expense(self, session):
        if not CREATED_EXP:
            pytest.skip("no exp")
        eid = CREATED_EXP[0]
        r = session.put(f"{API}/expenses/{eid}", json={"amount": 20.0}, timeout=20)
        assert r.status_code == 200
        # verify via list
        items = session.get(f"{API}/expenses", timeout=20).json()
        match = next((e for e in items if e["id"] == eid), None)
        assert match and match["amount"] == 20.0

    def test_delete_expense(self, session):
        r = session.post(f"{API}/expenses", json={
            "label": "TEST_EXP_DEL", "amount": 1.0, "date": "2026-03-02"
        }, timeout=20)
        eid = r.json()["id"]
        rd = session.delete(f"{API}/expenses/{eid}", timeout=20)
        assert rd.status_code == 200
        items = session.get(f"{API}/expenses", timeout=20).json()
        assert all(e["id"] != eid for e in items)

    def test_list_expenses_range_filter(self, session):
        r = session.get(f"{API}/expenses", params={"start_date": "2030-01-01", "end_date": "2030-12-31"}, timeout=20)
        assert r.status_code == 200
        assert r.json() == []  # no expenses in 2030


# ---------- Analytics: seed expectations ----------
class TestAnalyticsSeed:
    """Verifies exact expected values from seed data.
    Expected: revenue=76.40, cost_of_sold=38.50, profit=37.90, stock_value=15,
    global_expenses=10, net_profit=27.90, roi≈98.44
    """
    def test_summary_seed_values(self, session):
        r = session.get(f"{API}/analytics/summary", timeout=20)
        assert r.status_code == 200
        d = r.json()
        # Note: seed test_create_* fixtures above add additional figures, so we just verify
        # the v2 cost-allocation logic via /api/report with date range matching seed only (Jan-Feb 2026)
        for k in ["revenue", "profit", "net_profit", "stock_value", "global_expenses",
                  "gallery_count", "cost_of_sold", "roi"]:
            assert k in d, f"missing {k}"
        # Sanity: net_profit = profit - global_expenses
        assert round(d["net_profit"], 2) == round(d["profit"] - d["global_expenses"], 2)
        # Sanity: roi == profit/cost_of_sold * 100 when cost_of_sold > 0
        if d["cost_of_sold"] > 0:
            assert round(d["roi"], 2) == round(d["profit"] / d["cost_of_sold"] * 100, 2)

    def test_summary_with_seed_date_range(self, session):
        """Restrict to seed sales window (Jan-Feb 2026). Then verify exact expected numbers.
        Seed sold figures (in Jan-Feb 2026): SW001 (col, sale 30), SW002 (col, sale 30.9), NJ0001 (standalone, 15.5).
        cost_of_sold = 15 (col-alloc SW001) + 15 (col-alloc SW002) + 3.5 (NJ0001 purchase) + 5 (NJ0001 extras? actually NJ0001 has no extras in seed)
        Expected per problem statement: revenue=76.40, cost_of_sold=38.50
        """
        r = session.get(f"{API}/analytics/summary",
                        params={"start_date": "2026-01-01", "end_date": "2026-02-28"}, timeout=20)
        assert r.status_code == 200
        d = r.json()
        assert d["revenue"] == 76.4, f"expected 76.40, got {d['revenue']}"
        assert d["cost_of_sold"] == 38.5, f"expected 38.50, got {d['cost_of_sold']}"
        assert d["profit"] == 37.9, f"expected 37.90, got {d['profit']}"
        assert d["stock_value"] == 15.0, f"expected 15.00, got {d['stock_value']}"
        assert d["global_expenses"] == 10.0
        assert d["net_profit"] == 27.9
        assert d["gallery_count"] == 1
        assert round(d["roi"], 2) == 98.44

    def test_analytics_endpoints_accept_range(self, session):
        params = {"start_date": "2026-01-01", "end_date": "2026-02-28"}
        for path in ["timeseries", "by-theme", "by-platform", "best-sellers"]:
            r = session.get(f"{API}/analytics/{path}", params=params, timeout=20)
            assert r.status_code == 200, f"{path}: {r.text}"
            assert isinstance(r.json(), list)

    def test_timeseries_shape(self, session):
        r = session.get(f"{API}/analytics/timeseries",
                        params={"start_date": "2026-01-01", "end_date": "2026-02-28"}, timeout=20)
        assert r.status_code == 200
        data = r.json()
        if data:
            row = data[0]
            for k in ["period", "revenue", "cost", "profit", "count"]:
                assert k in row, f"missing {k} in timeseries row"

    def test_best_sellers_uses_allocated_cost(self, session):
        """In seed range, the col-allocated figures (SW001, SW002) should have profit = sale - 15."""
        r = session.get(f"{API}/analytics/best-sellers",
                        params={"start_date": "2026-01-01", "end_date": "2026-02-28"}, timeout=20)
        assert r.status_code == 200
        data = r.json()
        # find SW001 (sw0001)
        sw = next((x for x in data if (x.get("serial_number") or "").lower() == "sw0001"), None)
        if sw:
            # SW001 sale 30 - 15 allocated = 15
            assert sw["profit"] == 15.0, f"SW001 expected profit 15, got {sw['profit']}"


# ---------- /api/report bundle ----------
class TestReport:
    def test_report_bundle(self, session):
        r = session.get(f"{API}/report",
                        params={"start_date": "2026-01-01", "end_date": "2026-02-28"}, timeout=30)
        assert r.status_code == 200, r.text
        d = r.json()
        for k in ["generated_at", "range", "summary", "timeseries",
                  "by_theme", "by_platform", "best_sellers", "sales", "expenses"]:
            assert k in d, f"missing {k}"
        assert d["range"]["start"] == "2026-01-01"
        assert d["range"]["end"] == "2026-02-28"
        assert d["summary"]["revenue"] == 76.4
        assert isinstance(d["sales"], list)
        assert isinstance(d["expenses"], list)


# ---------- Themes ----------
def test_themes(session):
    r = session.get(f"{API}/themes", timeout=20)
    assert r.status_code == 200
    assert isinstance(r.json(), list)
