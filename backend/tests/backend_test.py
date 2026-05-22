"""Backend tests for Lego Minifigure Tracker."""
import os
import io
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://studsales-tracker.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

CREATED_IDS = []


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    return s


@pytest.fixture(scope="session", autouse=True)
def cleanup(session):
    yield
    for fid in CREATED_IDS:
        try:
            session.delete(f"{API}/minifigures/{fid}", timeout=20)
        except Exception:
            pass


# ---------- Health ----------
def test_root(session):
    r = session.get(f"{API}/", timeout=20)
    assert r.status_code == 200
    assert "message" in r.json()


# ---------- CRUD ----------
def test_create_minifigure_in_stock(session):
    payload = {
        "sku": "TEST_SKU_INSTOCK_1",
        "name": "TEST Stormtrooper",
        "theme": "Star Wars",
        "purchase_price": 5.5,
        "purchase_platform": "eBay",
        "status": "in_stock",
    }
    r = session.post(f"{API}/minifigures", json=payload, timeout=20)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["sku"] == payload["sku"]
    assert data["status"] == "in_stock"
    assert data["profit"] is None
    assert "id" in data
    CREATED_IDS.append(data["id"])


def test_create_minifigure_sold(session):
    payload = {
        "sku": "TEST_SKU_SOLD_1",
        "name": "TEST Batman",
        "theme": "DC",
        "purchase_price": 4.0,
        "sale_price": 12.5,
        "sale_date": "2025-06-15",
        "sale_platform": "BrickLink",
        "status": "sold",
    }
    r = session.post(f"{API}/minifigures", json=payload, timeout=20)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["status"] == "sold"
    assert data["profit"] == round(12.5 - 4.0, 2)
    CREATED_IDS.append(data["id"])


def test_list_minifigures(session):
    r = session.get(f"{API}/minifigures", timeout=20)
    assert r.status_code == 200
    assert isinstance(r.json(), list)
    assert len(r.json()) >= 2


def test_list_filter_status_in_stock(session):
    r = session.get(f"{API}/minifigures", params={"status": "in_stock"}, timeout=20)
    assert r.status_code == 200
    for d in r.json():
        assert d["status"] == "in_stock"


def test_list_filter_status_sold(session):
    r = session.get(f"{API}/minifigures", params={"status": "sold"}, timeout=20)
    assert r.status_code == 200
    for d in r.json():
        assert d["status"] == "sold"


def test_list_filter_theme(session):
    r = session.get(f"{API}/minifigures", params={"theme": "Star Wars"}, timeout=20)
    assert r.status_code == 200
    for d in r.json():
        assert d["theme"] == "Star Wars"


def test_list_search(session):
    r = session.get(f"{API}/minifigures", params={"search": "Stormtrooper"}, timeout=20)
    assert r.status_code == 200
    names = [d["name"] for d in r.json()]
    assert any("Stormtrooper" in n for n in names)


def test_get_minifigure(session):
    assert CREATED_IDS
    fid = CREATED_IDS[0]
    r = session.get(f"{API}/minifigures/{fid}", timeout=20)
    assert r.status_code == 200
    assert r.json()["id"] == fid


def test_get_minifigure_404(session):
    r = session.get(f"{API}/minifigures/nonexistent-id-xyz", timeout=20)
    assert r.status_code == 404


def test_update_minifigure(session):
    fid = CREATED_IDS[0]
    r = session.put(f"{API}/minifigures/{fid}", json={"notes": "updated note"}, timeout=20)
    assert r.status_code == 200
    assert r.json()["notes"] == "updated note"
    # verify persistence
    r2 = session.get(f"{API}/minifigures/{fid}", timeout=20)
    assert r2.json()["notes"] == "updated note"


def test_update_to_sold_computes_profit(session):
    # Create new in_stock then update to sold
    r = session.post(f"{API}/minifigures", json={
        "sku": "TEST_TOSOLD", "name": "TEST ToSold", "purchase_price": 3.0,
        "status": "in_stock"
    }, timeout=20)
    fid = r.json()["id"]
    CREATED_IDS.append(fid)
    r2 = session.put(f"{API}/minifigures/{fid}", json={
        "status": "sold", "sale_price": 10.0, "sale_date": "2025-07-10", "sale_platform": "eBay"
    }, timeout=20)
    assert r2.status_code == 200
    assert r2.json()["profit"] == 7.0


# ---------- Analytics ----------
def test_analytics_summary(session):
    r = session.get(f"{API}/analytics/summary", timeout=20)
    assert r.status_code == 200
    d = r.json()
    for k in ["total_items", "in_stock_count", "sold_count", "stock_value",
              "revenue", "profit", "roi", "avg_profit_per_sale"]:
        assert k in d
    assert d["total_items"] >= 2
    assert d["sold_count"] >= 1


def test_analytics_timeseries(session):
    r = session.get(f"{API}/analytics/timeseries", timeout=20)
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)
    if data:
        assert "month" in data[0] and "revenue" in data[0]


def test_analytics_by_theme(session):
    r = session.get(f"{API}/analytics/by-theme", timeout=20)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_analytics_by_platform(session):
    r = session.get(f"{API}/analytics/by-platform", timeout=20)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_analytics_best_sellers(session):
    r = session.get(f"{API}/analytics/best-sellers", timeout=20)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_themes(session):
    r = session.get(f"{API}/themes", timeout=20)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


# ---------- Upload ----------
def test_upload_and_download(session):
    # 1x1 PNG
    png = bytes.fromhex(
        "89504E470D0A1A0A0000000D49484452000000010000000108060000001F15C4"
        "890000000A49444154789C6300010000000500010D0A2DB40000000049454E44AE426082"
    )
    files = {"file": ("test.png", io.BytesIO(png), "image/png")}
    r = session.post(f"{API}/upload", files=files, timeout=60)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "path" in data and "url" in data
    # download
    r2 = session.get(f"{BASE_URL}{data['url']}", timeout=60)
    assert r2.status_code == 200
    assert r2.headers.get("content-type", "").startswith("image/")


# ---------- Extras (extra expenses) ----------
def test_create_minifigure_with_extras_profit(session):
    """purchase=10 + extras [Versand:3] + sale=20 -> profit=7, total_cost=13, extras_total=3"""
    payload = {
        "sku": "TEST_EXTRAS_1",
        "name": "TEST Extras Figure",
        "theme": "Star Wars",
        "purchase_price": 10.0,
        "sale_price": 20.0,
        "sale_date": "2025-08-01",
        "sale_platform": "eBay",
        "status": "sold",
        "extras": [{"label": "Versand", "amount": 3.0}],
    }
    r = session.post(f"{API}/minifigures", json=payload, timeout=20)
    assert r.status_code == 200, r.text
    d = r.json()
    CREATED_IDS.append(d["id"])
    assert d["extras_total"] == 3.0
    assert d["total_cost"] == 13.0
    assert d["profit"] == 7.0
    assert isinstance(d["extras"], list) and len(d["extras"]) == 1
    assert d["extras"][0]["label"] == "Versand"
    assert d["extras"][0]["amount"] == 3.0


def test_update_extras_recomputes(session):
    # create in-stock
    r = session.post(f"{API}/minifigures", json={
        "sku": "TEST_EXTRAS_UPD", "name": "TEST UpdExtras",
        "purchase_price": 5.0, "status": "in_stock",
    }, timeout=20)
    fid = r.json()["id"]
    CREATED_IDS.append(fid)
    # update with two extras
    r2 = session.put(f"{API}/minifigures/{fid}", json={
        "extras": [
            {"label": "Versand", "amount": 2.5},
            {"label": "Reinigung", "amount": 1.0},
        ],
        "status": "sold", "sale_price": 15.0,
        "sale_date": "2025-09-01", "sale_platform": "BrickLink",
    }, timeout=20)
    assert r2.status_code == 200
    d = r2.json()
    assert d["extras_total"] == 3.5
    assert d["total_cost"] == 8.5
    assert d["profit"] == 6.5
    # verify persisted
    r3 = session.get(f"{API}/minifigures/{fid}", timeout=20)
    assert r3.json()["extras_total"] == 3.5
    assert len(r3.json()["extras"]) == 2


def test_analytics_summary_has_total_extras(session):
    r = session.get(f"{API}/analytics/summary", timeout=20)
    assert r.status_code == 200
    d = r.json()
    assert "total_extras" in d
    assert d["total_extras"] >= 3.0  # from extras tests above


def test_analytics_timeseries_has_cost(session):
    r = session.get(f"{API}/analytics/timeseries", timeout=20)
    assert r.status_code == 200
    data = r.json()
    if data:
        assert "cost" in data[0]
        assert "profit" in data[0]


def test_delete_minifigure(session):
    r = session.post(f"{API}/minifigures", json={
        "sku": "TEST_DEL", "name": "TEST Delete", "purchase_price": 1.0
    }, timeout=20)
    fid = r.json()["id"]
    rd = session.delete(f"{API}/minifigures/{fid}", timeout=20)
    assert rd.status_code == 200
    rg = session.get(f"{API}/minifigures/{fid}", timeout=20)
    assert rg.status_code == 404
