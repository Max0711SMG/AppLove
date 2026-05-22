from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException, Response
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone
import requests
from collections import defaultdict


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Emergent Object Storage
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
    resp = requests.get(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key}, timeout=60,
    )
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


MIME = {
    "jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png",
    "gif": "image/gif", "webp": "image/webp",
}


# ============ Models ============
class ExtraExpense(BaseModel):
    label: str
    amount: float = 0.0


class MinifigureBase(BaseModel):
    sku: str
    name: str
    theme: Optional[str] = None
    set_id: Optional[str] = None
    condition: Optional[str] = "Gebraucht - Top"
    purchase_price: float = 0.0
    purchase_date: Optional[str] = None
    purchase_platform: Optional[str] = None
    seller: Optional[str] = None
    sale_price: Optional[float] = None
    sale_date: Optional[str] = None
    sale_platform: Optional[str] = None
    buyer: Optional[str] = None
    status: Literal["in_stock", "sold"] = "in_stock"
    notes: Optional[str] = ""
    images: List[str] = Field(default_factory=list)
    extras: List[ExtraExpense] = Field(default_factory=list)


class MinifigureCreate(MinifigureBase):
    pass


class MinifigureUpdate(BaseModel):
    sku: Optional[str] = None
    name: Optional[str] = None
    theme: Optional[str] = None
    set_id: Optional[str] = None
    condition: Optional[str] = None
    purchase_price: Optional[float] = None
    purchase_date: Optional[str] = None
    purchase_platform: Optional[str] = None
    seller: Optional[str] = None
    sale_price: Optional[float] = None
    sale_date: Optional[str] = None
    sale_platform: Optional[str] = None
    buyer: Optional[str] = None
    status: Optional[Literal["in_stock", "sold"]] = None
    notes: Optional[str] = None
    images: Optional[List[str]] = None
    extras: Optional[List[ExtraExpense]] = None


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


def serialize(doc: dict) -> dict:
    doc = {k: v for k, v in doc.items() if k != "_id"}
    doc["extras_total"] = extras_total(doc)
    doc["total_cost"] = total_cost(doc)
    doc["profit"] = compute_profit(doc)
    return doc


# ============ Minifigures CRUD ============
@api_router.post("/minifigures", response_model=Minifigure)
async def create_minifigure(payload: MinifigureCreate):
    now = datetime.now(timezone.utc).isoformat()
    doc = payload.model_dump()
    doc["id"] = str(uuid.uuid4())
    doc["created_at"] = now
    doc["updated_at"] = now
    await db.minifigures.insert_one(doc)
    return serialize(doc)


@api_router.get("/minifigures", response_model=List[Minifigure])
async def list_minifigures(
    status: Optional[str] = None,
    theme: Optional[str] = None,
    search: Optional[str] = None,
):
    q: dict = {}
    if status:
        q["status"] = status
    if theme:
        q["theme"] = theme
    if search:
        q["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"sku": {"$regex": search, "$options": "i"}},
            {"set_id": {"$regex": search, "$options": "i"}},
        ]
    docs = await db.minifigures.find(q, {"_id": 0}).sort("created_at", -1).to_list(2000)
    return [serialize(d) for d in docs]


@api_router.get("/minifigures/{fig_id}", response_model=Minifigure)
async def get_minifigure(fig_id: str):
    doc = await db.minifigures.find_one({"id": fig_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Minifigure not found")
    return serialize(doc)


@api_router.put("/minifigures/{fig_id}", response_model=Minifigure)
async def update_minifigure(fig_id: str, payload: MinifigureUpdate):
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    update["updated_at"] = datetime.now(timezone.utc).isoformat()
    result = await db.minifigures.update_one({"id": fig_id}, {"$set": update})
    if result.matched_count == 0:
        raise HTTPException(404, "Minifigure not found")
    doc = await db.minifigures.find_one({"id": fig_id}, {"_id": 0})
    return serialize(doc)


@api_router.delete("/minifigures/{fig_id}")
async def delete_minifigure(fig_id: str):
    result = await db.minifigures.delete_one({"id": fig_id})
    if result.deleted_count == 0:
        raise HTTPException(404, "Minifigure not found")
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


# ============ Analytics ============
@api_router.get("/analytics/summary")
async def analytics_summary():
    docs = await db.minifigures.find({}, {"_id": 0}).to_list(5000)
    total_items = len(docs)
    in_stock = [d for d in docs if d.get("status") == "in_stock"]
    sold = [d for d in docs if d.get("status") == "sold"]
    stock_value = sum(total_cost(d) for d in in_stock)
    revenue = sum(float(d.get("sale_price") or 0) for d in sold)
    cost_of_sold = sum(total_cost(d) for d in sold)
    total_extras = sum(extras_total(d) for d in docs)
    profit = revenue - cost_of_sold
    roi = (profit / cost_of_sold * 100) if cost_of_sold > 0 else 0.0
    avg_profit = (profit / len(sold)) if sold else 0.0
    avg_sale = (revenue / len(sold)) if sold else 0.0
    return {
        "total_items": total_items,
        "in_stock_count": len(in_stock),
        "sold_count": len(sold),
        "stock_value": round(stock_value, 2),
        "revenue": round(revenue, 2),
        "cost_of_sold": round(cost_of_sold, 2),
        "total_extras": round(total_extras, 2),
        "profit": round(profit, 2),
        "roi": round(roi, 2),
        "avg_profit_per_sale": round(avg_profit, 2),
        "avg_sale_price": round(avg_sale, 2),
    }


@api_router.get("/analytics/timeseries")
async def analytics_timeseries():
    docs = await db.minifigures.find({"status": "sold"}, {"_id": 0}).to_list(5000)
    by_month: dict = defaultdict(lambda: {"revenue": 0.0, "profit": 0.0, "cost": 0.0, "count": 0})
    for d in docs:
        sale_date = d.get("sale_date")
        if not sale_date:
            continue
        try:
            month = sale_date[:7]  # YYYY-MM
        except Exception:
            continue
        revenue = float(d.get("sale_price") or 0)
        cost = total_cost(d)
        by_month[month]["revenue"] += revenue
        by_month[month]["cost"] += cost
        by_month[month]["profit"] += (revenue - cost)
        by_month[month]["count"] += 1
    result = [
        {
            "month": m,
            "revenue": round(v["revenue"], 2),
            "cost": round(v["cost"], 2),
            "profit": round(v["profit"], 2),
            "count": v["count"],
        }
        for m, v in sorted(by_month.items())
    ]
    return result


@api_router.get("/analytics/by-theme")
async def analytics_by_theme():
    docs = await db.minifigures.find({"status": "sold"}, {"_id": 0}).to_list(5000)
    by_theme: dict = defaultdict(lambda: {"revenue": 0.0, "profit": 0.0, "count": 0})
    for d in docs:
        theme = d.get("theme") or "Sonstige"
        revenue = float(d.get("sale_price") or 0)
        cost = total_cost(d)
        by_theme[theme]["revenue"] += revenue
        by_theme[theme]["profit"] += (revenue - cost)
        by_theme[theme]["count"] += 1
    return [
        {"theme": t, "revenue": round(v["revenue"], 2), "profit": round(v["profit"], 2), "count": v["count"]}
        for t, v in sorted(by_theme.items(), key=lambda x: -x[1]["profit"])
    ]


@api_router.get("/analytics/by-platform")
async def analytics_by_platform():
    docs = await db.minifigures.find({"status": "sold"}, {"_id": 0}).to_list(5000)
    by_platform: dict = defaultdict(lambda: {"revenue": 0.0, "profit": 0.0, "count": 0})
    for d in docs:
        platform = d.get("sale_platform") or "Sonstige"
        revenue = float(d.get("sale_price") or 0)
        cost = total_cost(d)
        by_platform[platform]["revenue"] += revenue
        by_platform[platform]["profit"] += (revenue - cost)
        by_platform[platform]["count"] += 1
    return [
        {"platform": p, "revenue": round(v["revenue"], 2), "profit": round(v["profit"], 2), "count": v["count"]}
        for p, v in sorted(by_platform.items(), key=lambda x: -x[1]["revenue"])
    ]


@api_router.get("/analytics/best-sellers")
async def analytics_best_sellers(limit: int = 10):
    docs = await db.minifigures.find({"status": "sold"}, {"_id": 0}).to_list(5000)
    enriched = []
    for d in docs:
        revenue = float(d.get("sale_price") or 0)
        cost = total_cost(d)
        enriched.append({
            "id": d.get("id"),
            "name": d.get("name"),
            "sku": d.get("sku"),
            "theme": d.get("theme"),
            "revenue": round(revenue, 2),
            "profit": round(revenue - cost, 2),
        })
    enriched.sort(key=lambda x: -x["profit"])
    return enriched[:limit]


@api_router.get("/themes")
async def list_themes():
    themes = await db.minifigures.distinct("theme")
    return sorted([t for t in themes if t])


@api_router.get("/")
async def root():
    return {"message": "Lego Minifigure Tracker API", "version": "1.1"}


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
