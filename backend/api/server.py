from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException, Response, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone, timedelta
import requests
from collections import defaultdict


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

STORAGE_URL = "https://integrations.emergentagent.com/objstore/api/v1/storage"
EMERGENT_KEY = os.environ.get("EMERGENT_LLM_KEY")
APP_NAME = "minifig-tracker"
storage_key: Optional[str] = None

app = FastAPI()
api_router = APIRouter(prefix="/api")
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


def init_storage():
    global storage_key
    if storage_key:
        return storage_key
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": EMERGENT_KEY}, timeout=30)
    resp.raise_for_status()
    storage_key = resp.json()["storage_key"]
    return storage_key


def put_object(path: str, data: bytes, content_type: str) -> dict:
    key = init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data, timeout=120,
    )
    resp.raise_for_status()
    return resp.json()


def get_object(path: str):
    key = init_storage()
    resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


MIME = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "gif": "image/gif", "webp": "image/webp"}


# ============ Models ============
class ExtraExpense(BaseModel):
    label: str
    amount: float = 0.0


STATUS_VALUES = ("in_stock", "sold", "gallery")


class MinifigureBase(BaseModel):
    serial_number: str
    name: str
    theme: Optional[str] = None
    condition: Optional[str] = "Gebraucht - Top"
    purchase_price: float = 0.0
    purchase_date: Optional[str] = None
    purchase_platform: Optional[str] = None
    estimated_value: float = 0.0
    sale_price: Optional[float] = None
    sale_date: Optional[str] = None
    sale_platform: Optional[str] = None
    status: Literal["in_stock", "sold", "gallery"] = "in_stock"
    notes: Optional[str] = ""
    images: List[str] = Field(default_factory=list)
    extras: List[ExtraExpense] = Field(default_factory=list)
    collection_id: Optional[str] = None
    is_draft: bool = False


class MinifigureCreate(MinifigureBase):
    pass


class MinifigureUpdate(BaseModel):
    serial_number: Optional[str] = None
    name: Optional[str] = None
    theme: Optional[str] = None
    condition: Optional[str] = None
    purchase_price: Optional[float] = None
    purchase_date: Optional[str] = None
    purchase_platform: Optional[str] = None
    estimated_value: Optional[float] = None
    sale_price: Optional[float] = None
    sale_date: Optional[str] = None
    sale_platform: Optional[str] = None
    status: Optional[Literal["in_stock", "sold", "gallery"]] = None
    notes: Optional[str] = None
    images: Optional[List[str]] = None
    extras: Optional[List[ExtraExpense]] = None
    collection_id: Optional[str] = None
    is_draft: Optional[bool] = None


class Minifigure(MinifigureBase):
    model_config = ConfigDict(extra="ignore")
    id: str
    created_at: str
    updated_at: str
    profit: Optional[float] = None
    total_cost: float = 0.0
    extras_total: float = 0.0


def extras_total(doc: dict) -> float:
    return round(sum(float(e.get("amount") or 0) for e in (doc.get("extras") or [])), 2)


def total_cost(doc: dict) -> float:
    return round(float(doc.get("purchase_price") or 0) + extras_total(doc), 2)


def compute_profit(doc: dict) -> Optional[float]:
    if doc.get("status") == "sold" and doc.get("sale_price") is not None:
        return round(float(doc["sale_price"]) - total_cost(doc), 2)
    return None


def serialize_fig(doc: dict) -> dict:
    doc = {k: v for k, v in doc.items() if k != "_id"}
    # Backward compatibility: rename sku → serial_number for old data
    if "sku" in doc and "serial_number" not in doc:
        doc["serial_number"] = doc.pop("sku")
    doc.setdefault("collection_id", None)
    doc.setdefault("is_draft", False)
    doc["extras_total"] = extras_total(doc)
    doc["total_cost"] = total_cost(doc)
    doc["profit"] = compute_profit(doc)
    return doc


def date_in_range(date_str: Optional[str], start: Optional[str], end: Optional[str]) -> bool:
    if not date_str:
        return False
    try:
        d = datetime.fromisoformat(date_str[:10])
    except Exception:
        return False
    if start:
        try:
            s = datetime.fromisoformat(start[:10])
            if d < s:
                return False
        except Exception:
            pass
    if end:
        try:
            e = datetime.fromisoformat(end[:10])
            if d > e:
                return False
        except Exception:
            pass
    return True


def eff_date(doc: dict, primary: str) -> Optional[str]:
    """Effektives Datum: nutze primary (z.B. purchase_date / sale_date / date),
    sonst fallback auf created_at (damit Altdaten ohne Datum nicht verloren gehen)."""
    val = doc.get(primary)
    if val:
        return val[:10] if isinstance(val, str) else None
    created = doc.get("created_at")
    if created:
        return created[:10] if isinstance(created, str) else None
    return None


async def build_collection_cost_map():
    """Map collection_id -> (purchase_price, total_figure_count_excluding_drafts)"""
    cols = await db.collections.find({}, {"_id": 0}).to_list(500)
    figs = await db.minifigures.find({"collection_id": {"$ne": None}}, {"_id": 0}).to_list(5000)
    counts: dict = defaultdict(int)
    for f in figs:
        if not f.get("is_draft"):
            counts[f["collection_id"]] += 1
    return {c["id"]: (float(c.get("purchase_price") or 0), max(counts.get(c["id"], 0), 1)) for c in cols}


def cost_with_collection(doc: dict, col_map: dict) -> float:
    cid = doc.get("collection_id")
    if cid and cid in col_map:
        price, count = col_map[cid]
        return round(price / count + extras_total(doc), 2)
    return total_cost(doc)


# ============ Minifigures CRUD ============
@api_router.post("/minifigures", response_model=Minifigure)
async def create_minifigure(payload: MinifigureCreate):
    now = datetime.now(timezone.utc).isoformat()
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now
    doc["updated_at"] = now
    await db.minifigures.insert_one(doc)
    return serialize_fig(doc)


@api_router.get("/minifigures", response_model=List[Minifigure])
async def list_minifigures(
    status: Optional[str] = None,
    theme: Optional[str] = None,
    search: Optional[str] = None,
    collection_id: Optional[str] = None,
    is_draft: Optional[bool] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
):
    q: dict = {}
    if is_draft is True:
        q["is_draft"] = True
    elif is_draft is False:
        # Default: exclude drafts
        q["$or"] = [{"is_draft": False}, {"is_draft": {"$exists": False}}]
    if status:
        q["status"] = status
    if theme:
        q["theme"] = theme
    if collection_id:
        q["collection_id"] = collection_id
    if search:
        s_or = [
            {"name": {"$regex": search, "$options": "i"}},
            {"sku": {"$regex": search, "$options": "i"}},
            {"serial_number": {"$regex": search, "$options": "i"}},
        ]
        if "$or" in q:
            q = {"$and": [{"$or": q.pop("$or")}, {"$or": s_or}]}
        else:
            q["$or"] = s_or
    docs = await db.minifigures.find(q, {"_id": 0}).sort("created_at", -1).to_list(2000)
    # Schlichte Logik: total_cost = purchase_price + extras (KEINE Collection-Aufteilung).
    # Für Collection-Figuren ist purchase_price = 0 → Cost bleibt nur Extras.
    # profit (per-Figur, nur Standalone sinnvoll) = sale_price − purchase_price − extras.
    # Für Collection-Figuren zeigen wir profit = null (Gewinn entsteht auf Sammlungsebene).
    results = []
    for d in docs:
        f = serialize_fig(d)
        if f.get("collection_id"):
            f["profit"] = None  # Gewinn nur auf Sammlungsebene relevant
        results.append(f)
    if min_price is not None:
        results = [d for d in results if (d.get("sale_price") or d.get("purchase_price") or 0) >= min_price]
    if max_price is not None:
        results = [d for d in results if (d.get("sale_price") or d.get("purchase_price") or 0) <= max_price]
    return results


@api_router.get("/minifigures/{fig_id}", response_model=Minifigure)
async def get_minifigure(fig_id: str):
    doc = await db.minifigures.find_one({"id": fig_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Minifigure not found")
    f = serialize_fig(doc)
    if f.get("collection_id"):
        f["profit"] = None
    return f


@api_router.put("/minifigures/{fig_id}", response_model=Minifigure)
async def update_minifigure(fig_id: str, payload: MinifigureUpdate):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.minifigures.update_one({"id": fig_id}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(404, "Minifigure not found")
    doc = await db.minifigures.find_one({"id": fig_id}, {"_id": 0})
    return serialize_fig(doc)


@api_router.delete("/minifigures/{fig_id}")
async def delete_minifigure(fig_id: str):
    result = await db.minifigures.delete_one({"id": fig_id})
    if result.deleted_count == 0:
        raise HTTPException(404, "Minifigure not found")
    return {"ok": True}


# ============ Collections ============
class CollectionBase(BaseModel):
    name: str
    description: Optional[str] = ""
    image: Optional[str] = None
    purchase_price: float = 0.0
    purchase_date: Optional[str] = None
    purchase_platform: Optional[str] = None


class CollectionCreate(CollectionBase):
    pass


class CollectionUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    image: Optional[str] = None
    purchase_price: Optional[float] = None
    purchase_date: Optional[str] = None
    purchase_platform: Optional[str] = None


class Collection(CollectionBase):
    model_config = ConfigDict(extra="ignore")
    id: str
    created_at: str
    updated_at: str


@api_router.post("/collections", response_model=Collection)
async def create_collection(payload: CollectionCreate):
    now = datetime.now(timezone.utc).isoformat()
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now
    doc["updated_at"] = now
    await db.collections.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}


@api_router.get("/collections")
async def list_collections():
    docs = await db.collections.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    out = []
    for c in docs:
        figs = await db.minifigures.find({"collection_id": c["id"]}, {"_id": 0}).to_list(2000)
        figs = [serialize_fig(f) for f in figs if not f.get("is_draft")]
        in_stock = [f for f in figs if f.get("status") == "in_stock"]
        sold = [f for f in figs if f.get("status") == "sold"]
        gallery = [f for f in figs if f.get("status") == "gallery"]
        revenue = round(sum(float(f.get("sale_price") or 0) for f in sold), 2)
        col_cost = float(c.get("purchase_price") or 0)
        out.append({
            **c,
            "purchase_price": col_cost,
            "figure_count": len(figs),
            "in_stock_count": len(in_stock),
            "sold_count": len(sold),
            "gallery_count": len(gallery),
            "revenue": revenue,
            "profit": round(revenue - col_cost, 2),
        })
    return out


@api_router.get("/collections/{cid}")
async def get_collection(cid: str):
    doc = await db.collections.find_one({"id": cid}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Collection not found")
    return doc


@api_router.put("/collections/{cid}", response_model=Collection)
async def update_collection(cid: str, payload: CollectionUpdate):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.collections.update_one({"id": cid}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(404, "Collection not found")
    doc = await db.collections.find_one({"id": cid}, {"_id": 0})
    return doc


@api_router.delete("/collections/{cid}")
async def delete_collection(cid: str):
    # detach figures from collection
    await db.minifigures.update_many({"collection_id": cid}, {"$set": {"collection_id": None}})
    result = await db.collections.delete_one({"id": cid})
    if result.deleted_count == 0:
        raise HTTPException(404, "Collection not found")
    return {"ok": True}


# ============ Global Expenses ============
class GlobalExpenseBase(BaseModel):
    label: str
    amount: float
    date: Optional[str] = None
    category: Optional[str] = "Sonstiges"
    notes: Optional[str] = ""


class GlobalExpenseCreate(GlobalExpenseBase):
    pass


class GlobalExpenseUpdate(BaseModel):
    label: Optional[str] = None
    amount: Optional[float] = None
    date: Optional[str] = None
    category: Optional[str] = None
    notes: Optional[str] = None


class GlobalExpense(GlobalExpenseBase):
    model_config = ConfigDict(extra="ignore")
    id: str
    created_at: str


@api_router.post("/expenses", response_model=GlobalExpense)
async def create_expense(payload: GlobalExpenseCreate):
    now = datetime.now(timezone.utc).isoformat()
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now
    if not doc.get("date"):
        doc["date"] = now[:10]
    await db.expenses.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}


@api_router.get("/expenses")
async def list_expenses(start_date: Optional[str] = None, end_date: Optional[str] = None):
    docs = await db.expenses.find({}, {"_id": 0}).sort("date", -1).to_list(2000)
    if start_date or end_date:
        docs = [d for d in docs if date_in_range(d.get("date"), start_date, end_date)]
    return docs


@api_router.put("/expenses/{eid}", response_model=GlobalExpense)
async def update_expense(eid: str, payload: GlobalExpenseUpdate):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    result = await db.expenses.update_one({"id": eid}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(404, "Expense not found")
    doc = await db.expenses.find_one({"id": eid}, {"_id": 0})
    return doc


@api_router.delete("/expenses/{eid}")
async def delete_expense(eid: str):
    result = await db.expenses.delete_one({"id": eid})
    if result.deleted_count == 0:
        raise HTTPException(404, "Expense not found")
    return {"ok": True}


# ============ Image upload ============
@api_router.post("/upload")
async def upload(file: UploadFile = File(...)):
    ext = (file.filename or "img").split(".")[-1].lower()
    content_type = MIME.get(ext, file.content_type or "application/octet-stream")
    path = f"{APP_NAME}/images/{uuid.uuid4()}.{ext}"
    data = await file.read()
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(413, "File too large (max 10MB)")
    result = put_object(path, data, content_type)
    record = {
        "id": str(uuid.uuid4()),
        "storage_path": result["path"],
        "original_filename": file.filename,
        "content_type": content_type,
        "size": result.get("size", len(data)),
        "is_deleted": False,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.files.insert_one(record)
    return {"path": result["path"], "url": f"/api/files/{result['path']}"}


@api_router.get("/files/{path:path}")
async def download(path: str):
    record = await db.files.find_one({"storage_path": path, "is_deleted": False}, {"_id": 0})
    if not record:
        raise HTTPException(404, "File not found")
    data, ct = get_object(path)
    return Response(content=data, media_type=record.get("content_type", ct))


# ============ Analytics with range filter ============
async def _figures_in_range(start_date: Optional[str], end_date: Optional[str]):
    docs = await db.minifigures.find({"status": "sold"}, {"_id": 0}).to_list(5000)
    docs = [serialize_fig(d) for d in docs if not d.get("is_draft")]
    if start_date or end_date:
        docs = [d for d in docs if date_in_range(d.get("sale_date"), start_date, end_date)]
    return docs


@api_router.get("/analytics/summary")
async def analytics_summary(start_date: Optional[str] = None, end_date: Optional[str] = None):
    """
    Cashflow-Logik:
      Gewinn = Σ Verkäufe (Cash IN)
               − Σ aller Collection-Käufe (Cash OUT)
               − Σ aller Einzelfigur-Käufe ohne Collection (Cash OUT)
               − Σ aller Extra-Kosten (Cash OUT)
               − Σ aller globalen Ausgaben (Cash OUT)
    Datumsfilter wirken auf das jeweilige Datum (sale_date, purchase_date, date).
    """
    all_docs = await db.minifigures.find({}, {"_id": 0}).to_list(5000)
    all_docs = [serialize_fig(d) for d in all_docs if not d.get("is_draft")]
    in_stock = [d for d in all_docs if d.get("status") == "in_stock"]
    gallery = [d for d in all_docs if d.get("status") == "gallery"]
    sold_all = [d for d in all_docs if d.get("status") == "sold"]

    # --- Cash IN: Verkäufe (gefiltert nach sale_date, Fallback: created_at) ---
    if start_date or end_date:
        sold = [d for d in sold_all if date_in_range(eff_date(d, "sale_date"), start_date, end_date)]
    else:
        sold = sold_all
    revenue = sum(float(d.get("sale_price") or 0) for d in sold)

    # --- Cash OUT: Collections (gefiltert nach purchase_date, Fallback: created_at) ---
    cols = await db.collections.find({}, {"_id": 0}).to_list(500)
    if start_date or end_date:
        cols_in_range = [c for c in cols if date_in_range(eff_date(c, "purchase_date"), start_date, end_date)]
    else:
        cols_in_range = cols
    collection_costs = sum(float(c.get("purchase_price") or 0) for c in cols_in_range)

    # --- Cash OUT: Einzelfiguren ohne Collection (gefiltert nach purchase_date, Fallback: created_at) ---
    standalone = [d for d in all_docs if not d.get("collection_id")]
    if start_date or end_date:
        standalone_in_range = [d for d in standalone if date_in_range(eff_date(d, "purchase_date"), start_date, end_date)]
    else:
        standalone_in_range = standalone
    standalone_costs = sum(float(d.get("purchase_price") or 0) for d in standalone_in_range)

    # --- Cash OUT: Extra-Kosten aller Figuren (gefiltert nach purchase_date, Fallback: created_at) ---
    if start_date or end_date:
        figs_for_extras = [d for d in all_docs if date_in_range(eff_date(d, "purchase_date"), start_date, end_date)]
    else:
        figs_for_extras = all_docs
    extras_costs = sum(extras_total(d) for d in figs_for_extras)

    # --- Cash OUT: globale Ausgaben (gefiltert nach date, Fallback: created_at) ---
    expenses = await db.expenses.find({}, {"_id": 0}).to_list(2000)
    if start_date or end_date:
        expenses = [e for e in expenses if date_in_range(eff_date(e, "date"), start_date, end_date)]
    global_expenses = sum(float(e.get("amount") or 0) for e in expenses)

    total_outflow = collection_costs + standalone_costs + extras_costs + global_expenses
    cashflow_profit = revenue - total_outflow

    # Bestandswert = geschätzter Marktwert der Figuren im Bestand
    # Priorität: estimated_value > sale_price (Wunschpreis) > purchase_price (Standalone)
    def stock_unit_value(d: dict) -> float:
        ev = float(d.get("estimated_value") or 0)
        if ev > 0:
            return ev
        sp = d.get("sale_price")
        if sp is not None and float(sp) > 0:
            return float(sp)
        if not d.get("collection_id"):
            return float(d.get("purchase_price") or 0)
        return 0.0

    stock_value = sum(stock_unit_value(d) for d in in_stock)

    roi = (cashflow_profit / total_outflow * 100) if total_outflow > 0 else 0.0
    avg_sale = (revenue / len(sold)) if sold else 0.0

    # Pro-Figur Kosten für sold (nur Standalone macht Sinn; Collection-Figuren ohne Anteil)
    cost_of_sold_standalone = sum(float(d.get("purchase_price") or 0) + extras_total(d) for d in sold if not d.get("collection_id"))

    return {
        "total_items": len(all_docs),
        "in_stock_count": len(in_stock),
        "sold_count": len(sold),
        "gallery_count": len(gallery),
        "stock_value": round(stock_value, 2),
        "revenue": round(revenue, 2),
        "collection_costs": round(collection_costs, 2),
        "standalone_costs": round(standalone_costs, 2),
        "extras_costs": round(extras_costs, 2),
        "global_expenses": round(global_expenses, 2),
        "total_outflow": round(total_outflow, 2),
        # Cashflow-Gewinn ist der Hauptwert; "profit" + "net_profit" Aliase für Abwärtskompatibilität
        "profit": round(cashflow_profit, 2),
        "net_profit": round(cashflow_profit, 2),
        "cashflow_profit": round(cashflow_profit, 2),
        # Legacy-Feld (nur Standalone-Cost der verkauften Figuren) — nicht mehr im UI nutzen
        "cost_of_sold": round(cost_of_sold_standalone, 2),
        "roi": round(roi, 2),
        "avg_profit_per_sale": round((cashflow_profit / len(sold)) if sold else 0.0, 2),
        "avg_sale_price": round(avg_sale, 2),
    }


async def _sold_with_allocated_cost(start_date, end_date):
    """Sold figures with own_cost (purchase_price + extras, KEINE Collection-Aufteilung)."""
    docs = await db.minifigures.find({"status": "sold"}, {"_id": 0}).to_list(5000)
    docs = [serialize_fig(d) for d in docs if not d.get("is_draft")]
    if start_date or end_date:
        docs = [d for d in docs if date_in_range(d.get("sale_date"), start_date, end_date)]
    for d in docs:
        # Eigenkosten der Figur (ohne Collection-Anteil)
        d["allocated_cost"] = (float(d.get("purchase_price") or 0) if not d.get("collection_id") else 0.0) + extras_total(d)
    return docs


@api_router.get("/analytics/timeseries")
async def analytics_timeseries(start_date: Optional[str] = None, end_date: Optional[str] = None, granularity: str = "month"):
    """
    Cashflow-Zeitreihe:
      - Umsatz = Verkäufe in der Periode (sale_date)
      - Kosten = Collection-Käufe + Einzelfigur-Käufe + Extras + globale Ausgaben in der Periode (purchase_date / date)
      - Gewinn = Umsatz − Kosten
    """
    fmt = "%Y-%m-%d" if granularity == "day" else "%Y-%m"
    by_period: dict = defaultdict(lambda: {"revenue": 0.0, "profit": 0.0, "cost": 0.0, "count": 0})

    def _period(date_str: Optional[str]):
        if not date_str:
            return None
        try:
            return datetime.fromisoformat(date_str[:10]).strftime(fmt)
        except Exception:
            return None

    # Verkäufe (Cash IN)
    all_docs = await db.minifigures.find({}, {"_id": 0}).to_list(5000)
    all_docs = [serialize_fig(d) for d in all_docs if not d.get("is_draft")]
    sold = [d for d in all_docs if d.get("status") == "sold"]
    if start_date or end_date:
        sold = [d for d in sold if date_in_range(eff_date(d, "sale_date"), start_date, end_date)]
    for d in sold:
        p = _period(eff_date(d, "sale_date"))
        if not p:
            continue
        revenue = float(d.get("sale_price") or 0)
        by_period[p]["revenue"] += revenue
        by_period[p]["count"] += 1

    # Collection-Käufe (Cash OUT)
    cols = await db.collections.find({}, {"_id": 0}).to_list(500)
    if start_date or end_date:
        cols = [c for c in cols if date_in_range(eff_date(c, "purchase_date"), start_date, end_date)]
    for c in cols:
        p = _period(eff_date(c, "purchase_date"))
        if not p:
            continue
        by_period[p]["cost"] += float(c.get("purchase_price") or 0)

    # Einzelfigur-Käufe ohne Collection + Extras (Cash OUT)
    figs_purchases = [d for d in all_docs]
    if start_date or end_date:
        figs_purchases = [d for d in figs_purchases if date_in_range(eff_date(d, "purchase_date"), start_date, end_date)]
    for d in figs_purchases:
        p = _period(eff_date(d, "purchase_date"))
        if not p:
            continue
        if not d.get("collection_id"):
            by_period[p]["cost"] += float(d.get("purchase_price") or 0)
        by_period[p]["cost"] += extras_total(d)

    # Globale Ausgaben (Cash OUT)
    expenses = await db.expenses.find({}, {"_id": 0}).to_list(2000)
    if start_date or end_date:
        expenses = [e for e in expenses if date_in_range(eff_date(e, "date"), start_date, end_date)]
    for e in expenses:
        p = _period(eff_date(e, "date"))
        if not p:
            continue
        by_period[p]["cost"] += float(e.get("amount") or 0)

    for p, v in by_period.items():
        v["profit"] = v["revenue"] - v["cost"]

    return [
        {"period": p, "revenue": round(v["revenue"], 2), "cost": round(v["cost"], 2), "profit": round(v["profit"], 2), "count": v["count"]}
        for p, v in sorted(by_period.items())
    ]


@api_router.get("/analytics/by-theme")
async def analytics_by_theme(start_date: Optional[str] = None, end_date: Optional[str] = None):
    docs = await _sold_with_allocated_cost(start_date, end_date)
    by_theme: dict = defaultdict(lambda: {"revenue": 0.0, "profit": 0.0, "count": 0})
    for d in docs:
        theme = d.get("theme") or "Sonstige"
        revenue = float(d.get("sale_price") or 0)
        cost = d.get("allocated_cost", 0)
        by_theme[theme]["revenue"] += revenue
        by_theme[theme]["profit"] += (revenue - cost)
        by_theme[theme]["count"] += 1
    return [
        {"theme": t, "revenue": round(v["revenue"], 2), "profit": round(v["profit"], 2), "count": v["count"]}
        for t, v in sorted(by_theme.items(), key=lambda x: -x[1]["profit"])
    ]


@api_router.get("/analytics/by-platform")
async def analytics_by_platform(start_date: Optional[str] = None, end_date: Optional[str] = None):
    docs = await _sold_with_allocated_cost(start_date, end_date)
    by_platform: dict = defaultdict(lambda: {"revenue": 0.0, "profit": 0.0, "count": 0})
    for d in docs:
        platform = d.get("sale_platform") or "Sonstige"
        revenue = float(d.get("sale_price") or 0)
        cost = d.get("allocated_cost", 0)
        by_platform[platform]["revenue"] += revenue
        by_platform[platform]["profit"] += (revenue - cost)
        by_platform[platform]["count"] += 1
    return [
        {"platform": p, "revenue": round(v["revenue"], 2), "profit": round(v["profit"], 2), "count": v["count"]}
        for p, v in sorted(by_platform.items(), key=lambda x: -x[1]["revenue"])
    ]


@api_router.get("/analytics/best-sellers")
async def analytics_best_sellers(limit: int = 10, start_date: Optional[str] = None, end_date: Optional[str] = None):
    docs = await _sold_with_allocated_cost(start_date, end_date)
    enriched = []
    for d in docs:
        revenue = float(d.get("sale_price") or 0)
        cost = d.get("allocated_cost", 0)
        enriched.append({
            "id": d.get("id"),
            "name": d.get("name"),
            "serial_number": d.get("serial_number") or d.get("sku"),
            "theme": d.get("theme"),
            "revenue": round(revenue, 2),
            "profit": round(revenue - cost, 2) if not d.get("collection_id") else None,
            "from_collection": bool(d.get("collection_id")),
        })
    enriched.sort(key=lambda x: -x["revenue"])
    return enriched[:limit]


@api_router.get("/themes")
async def list_themes():
    themes = await db.minifigures.distinct("theme")
    return sorted([t for t in themes if t])


# ============ Report (data only, frontend builds PDF/PNG) ============
@api_router.get("/report")
async def report(start_date: Optional[str] = None, end_date: Optional[str] = None):
    summary = await analytics_summary(start_date, end_date)
    timeseries = await analytics_timeseries(start_date, end_date)
    by_theme = await analytics_by_theme(start_date, end_date)
    by_platform = await analytics_by_platform(start_date, end_date)
    best = await analytics_best_sellers(10, start_date, end_date)
    sold = await _figures_in_range(start_date, end_date)
    expenses = await db.expenses.find({}, {"_id": 0}).to_list(2000)
    if start_date or end_date:
        expenses = [e for e in expenses if date_in_range(e.get("date"), start_date, end_date)]
    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "range": {"start": start_date, "end": end_date},
        "summary": summary,
        "timeseries": timeseries,
        "by_theme": by_theme,
        "by_platform": by_platform,
        "best_sellers": best,
        "sales": [
            {
                "name": d.get("name"),
                "serial_number": d.get("serial_number") or d.get("sku"),
                "theme": d.get("theme"),
                "sale_date": d.get("sale_date"),
                "sale_platform": d.get("sale_platform"),
                "sale_price": d.get("sale_price"),
                "total_cost": d.get("total_cost"),
                "profit": d.get("profit"),
            }
            for d in sorted(sold, key=lambda x: x.get("sale_date") or "", reverse=True)
        ],
        "expenses": expenses,
    }


@api_router.get("/")
async def root():
    return {"message": "Studsale Tracker API", "version": "2.0"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def startup():
    try:
        init_storage()
        logger.info("Storage initialized")
    except Exception as e:
        logger.error(f"Storage init failed: {e}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
