"""FitAI - AI Commerce Decision Intelligence Platform - Backend."""
import os
import uuid
import logging
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Any

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header, status, UploadFile, File, Form
from fastapi.responses import StreamingResponse
import base64
import re
import io
import requests as _req
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict
import bcrypt
import jwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ.get("JWT_SECRET", "dev-secret")
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="FitAI API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("fitai")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# =============== MODELS ================
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class BodyProfile(BaseModel):
    model_config = ConfigDict(extra="ignore")
    gender: Optional[str] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    bust_cm: Optional[float] = None
    waist_cm: Optional[float] = None
    hip_cm: Optional[float] = None
    shoe_size: Optional[float] = None
    style_prefs: List[str] = []
    fav_colors: List[str] = []
    fav_brands: List[str] = []


class User(BaseModel):
    id: str
    email: str
    name: str
    role: str = "user"
    body_profile: BodyProfile = Field(default_factory=BodyProfile)
    created_at: str


class SizeFeedback(BaseModel):
    product_id: str
    size: str
    fit: str  # "small", "perfect", "large"


class ChatMessage(BaseModel):
    message: str
    session_id: Optional[str] = None


# =============== AUTH ================
def hash_pw(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_pw(pw: str, hashed: str) -> bool:
    return bcrypt.checkpw(pw.encode(), hashed.encode())


def make_token(user_id: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(days=30),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm="HS256")


async def current_user(authorization: Optional[str] = Header(None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing token")
    token = authorization.split(" ", 1)[1]
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


async def require_admin(user: dict = Depends(current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    return user


# =============== SEED DATA ================
SEED_PRODUCTS = [
    {"name": "Oversized Cotton Tee", "brand": "Zara", "category": "Tops", "price": 1299, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800",
     "sizes": ["XS", "S", "M", "L", "XL"], "colors": ["Black", "White", "Beige"],
     "tags": ["casual", "streetwear", "unisex"], "gender": "unisex",
     "description": "Relaxed drop-shoulder tee in 100% organic cotton. Effortless everyday staple."},
    {"name": "High-Rise Wide Leg Jeans", "brand": "Levi's", "category": "Bottoms", "price": 3499, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800",
     "sizes": ["26", "28", "30", "32", "34"], "colors": ["Indigo", "Black"],
     "tags": ["denim", "y2k", "trending"], "gender": "women",
     "description": "Vintage-inspired wide leg with a flattering high rise. 100% cotton denim."},
    {"name": "Chunky Retro Sneaker", "brand": "Nike", "category": "Shoes", "price": 8999, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1559050993-d4e4fbf11769?w=800",
     "sizes": ["6", "7", "8", "9", "10"], "colors": ["White", "Off-White"],
     "tags": ["sneakers", "streetwear", "trending"], "gender": "unisex",
     "description": "Bulky-sole silhouette with premium suede overlays. All-day cushioning."},
    {"name": "Air Jordan 1 Retro", "brand": "Nike", "category": "Shoes", "price": 12999, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1542219550-37153d387c27?w=800",
     "sizes": ["6", "7", "8", "9", "10", "11"], "colors": ["Grey/White"],
     "tags": ["sneakers", "iconic", "collector"], "gender": "unisex",
     "description": "The iconic AJ1 silhouette in muted grey and white. Genuine leather build."},
    {"name": "Cropped Bomber Jacket", "brand": "H&M", "category": "Outerwear", "price": 2999, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1551232864-3f0890e580d9?w=800",
     "sizes": ["XS", "S", "M", "L"], "colors": ["Olive", "Black"],
     "tags": ["y2k", "layering", "college"], "gender": "women",
     "description": "Boxy cropped bomber with ribbed cuffs. Layer-ready for cool campus days."},
    {"name": "Slim Fit Chinos", "brand": "Uniqlo", "category": "Bottoms", "price": 2299, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800",
     "sizes": ["28", "30", "32", "34", "36"], "colors": ["Khaki", "Navy", "Black"],
     "tags": ["smart-casual", "workwear"], "gender": "men",
     "description": "Tailored slim chinos with slight stretch. From lecture to lunch."},
    {"name": "Silk Slip Dress", "brand": "Zara", "category": "Dresses", "price": 3999, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=800",
     "sizes": ["XS", "S", "M", "L"], "colors": ["Champagne", "Black", "Blush"],
     "tags": ["party", "evening", "minimal"], "gender": "women",
     "description": "Bias-cut silk-blend slip dress. Effortless dinner-and-drinks classic."},
    {"name": "Ribbed Knit Cardigan", "brand": "H&M", "category": "Tops", "price": 1899, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=800",
     "sizes": ["S", "M", "L", "XL"], "colors": ["Cream", "Sage", "Charcoal"],
     "tags": ["cozy", "layering"], "gender": "unisex",
     "description": "Fine-gauge ribbed cardigan with mother-of-pearl buttons."},
    {"name": "Pleated Mini Skirt", "brand": "Urban Outfitters", "category": "Bottoms", "price": 2199, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1583496661160-fb5886a13d0e?w=800",
     "sizes": ["XS", "S", "M", "L"], "colors": ["Plaid", "Black"],
     "tags": ["preppy", "y2k", "college"], "gender": "women",
     "description": "Playful pleated mini with a soft satin lining."},
    {"name": "Leather Crossbody Bag", "brand": "Coach", "category": "Accessories", "price": 5499, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800",
     "sizes": ["One Size"], "colors": ["Tan", "Black", "Burgundy"],
     "tags": ["luxury", "essential"], "gender": "women",
     "description": "Handcrafted pebbled leather crossbody with adjustable strap."},
    {"name": "Oversized Blazer", "brand": "Mango", "category": "Outerwear", "price": 4599, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800",
     "sizes": ["XS", "S", "M", "L"], "colors": ["Camel", "Black", "Grey"],
     "tags": ["smart-casual", "power-dressing"], "gender": "women",
     "description": "Menswear-inspired oversized blazer with satin lapels."},
    {"name": "Cargo Wide Pants", "brand": "Dickies", "category": "Bottoms", "price": 2799, "currency": "INR",
     "image": "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=800",
     "sizes": ["28", "30", "32", "34", "36"], "colors": ["Sage", "Black", "Beige"],
     "tags": ["streetwear", "utility", "trending"], "gender": "unisex",
     "description": "Utility cargos with roomy pockets and clean drape."},
]


BRAND_SIZE_ADJ = {
    "Zara": -0.5, "H&M": 0.0, "Uniqlo": -0.3, "Nike": 0.2,
    "Levi's": 0.1, "Coach": 0.0, "Urban Outfitters": -0.2, "Mango": -0.4, "Dickies": 0.3,
}


# Deterministic sustainability data per product name for the seed set.
# eco_score: 0-100 higher=better. rating: A/B/C/D/E.
def _rate(score: int) -> str:
    if score >= 80: return "A"
    if score >= 65: return "B"
    if score >= 50: return "C"
    if score >= 35: return "D"
    return "E"


SUSTAINABILITY = {
    "Oversized Cotton Tee": {"fabric": "100% organic cotton", "eco_score": 82},
    "High-Rise Wide Leg Jeans": {"fabric": "98% cotton, 2% elastane", "eco_score": 58},
    "Chunky Retro Sneaker": {"fabric": "Synthetic leather + rubber", "eco_score": 42},
    "Air Jordan 1 Retro": {"fabric": "Full-grain leather + rubber", "eco_score": 48},
    "Cropped Bomber Jacket": {"fabric": "70% recycled polyester, 30% cotton", "eco_score": 72},
    "Slim Fit Chinos": {"fabric": "97% cotton, 3% spandex", "eco_score": 62},
    "Silk Slip Dress": {"fabric": "80% viscose, 20% silk", "eco_score": 55},
    "Ribbed Knit Cardigan": {"fabric": "50% recycled wool, 50% acrylic", "eco_score": 68},
    "Pleated Mini Skirt": {"fabric": "100% polyester", "eco_score": 40},
    "Leather Crossbody Bag": {"fabric": "Full-grain leather, cotton lining", "eco_score": 52},
    "Oversized Blazer": {"fabric": "68% polyester, 30% viscose, 2% elastane", "eco_score": 45},
    "Cargo Wide Pants": {"fabric": "100% ripstop cotton", "eco_score": 75},
}


def enrich_sustainability(p: dict) -> dict:
    if p.get("eco_score") is None:
        s = SUSTAINABILITY.get(p.get("name"), {"fabric": "Mixed fibres", "eco_score": 50})
        p["fabric"] = s["fabric"]
        p["eco_score"] = s["eco_score"]
    p["eco_rating"] = _rate(p["eco_score"])
    return p


async def seed_products():
    count = await db.products.count_documents({})
    if count > 0:
        # backfill sustainability fields on legacy docs if missing
        async for doc in db.products.find({"eco_score": {"$exists": False}}):
            s = SUSTAINABILITY.get(doc.get("name"), {"fabric": "Mixed fibres", "eco_score": 50})
            await db.products.update_one(
                {"_id": doc["_id"]},
                {"$set": {"fabric": s["fabric"], "eco_score": s["eco_score"]}},
            )
        return
    for p in SEED_PRODUCTS:
        s = SUSTAINABILITY.get(p["name"], {"fabric": "Mixed fibres", "eco_score": 50})
        doc = {"id": str(uuid.uuid4()), "created_at": now_iso(),
               "fabric": s["fabric"], "eco_score": s["eco_score"], **p}
        await db.products.insert_one(doc)
    log.info(f"Seeded {len(SEED_PRODUCTS)} products")


async def seed_admin():
    admin = await db.users.find_one({"email": "admin@fitai.com"})
    if admin:
        return
    doc = {
        "id": str(uuid.uuid4()),
        "email": "admin@fitai.com",
        "name": "Admin",
        "password": hash_pw("admin1234"),
        "role": "admin",
        "body_profile": BodyProfile().model_dump(),
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    log.info("Seeded admin: admin@fitai.com / admin1234")

    demo = await db.users.find_one({"email": "priya@fitai.com"})
    if not demo:
        doc = {
            "id": str(uuid.uuid4()),
            "email": "priya@fitai.com",
            "name": "Priya Sharma",
            "password": hash_pw("priya1234"),
            "role": "user",
            "body_profile": {
                "gender": "women", "height_cm": 165, "weight_kg": 55,
                "bust_cm": 86, "waist_cm": 68, "hip_cm": 92, "shoe_size": 7,
                "style_prefs": ["streetwear", "y2k", "minimal"],
                "fav_colors": ["black", "beige", "sage"],
                "fav_brands": ["Zara", "H&M", "Nike"],
            },
            "created_at": now_iso(),
        }
        await db.users.insert_one(doc)


@app.on_event("startup")
async def on_startup():
    await seed_products()
    await seed_admin()
    # backfill share_id on old looks
    async for doc in db.looks.find({"share_id": {"$exists": False}}):
        await db.looks.update_one(
            {"_id": doc["_id"]},
            {"$set": {"share_id": str(uuid.uuid4()).replace("-", "")[:12]}},
        )


# =============== AI HELPERS ================
def compute_confidence(user: dict, product: dict) -> dict:
    """Deterministic-but-personalized confidence score."""
    profile = user.get("body_profile", {}) or {}
    score = 50.0
    reasons = []

    if product.get("brand") in (profile.get("fav_brands") or []):
        score += 15
        reasons.append(f"You love {product['brand']}")
    for tag in product.get("tags", []):
        if tag in (profile.get("style_prefs") or []):
            score += 8
            reasons.append(f"Matches your {tag} style")
    for c in product.get("colors", []):
        if c.lower() in [x.lower() for x in (profile.get("fav_colors") or [])]:
            score += 6
            reasons.append(f"In your favorite color {c}")
            break

    gender = profile.get("gender")
    if gender and product.get("gender") in (gender, "unisex"):
        score += 5

    score = max(20.0, min(98.0, score))

    if not reasons:
        reasons = ["Trending among students like you", "Highly rated in this category"]

    return {"score": round(score, 1), "reasons": reasons[:3]}


def predict_size(user: dict, product: dict) -> dict:
    """Simple size prediction using bust/chest + brand adjustment."""
    profile = user.get("body_profile", {}) or {}
    sizes = product.get("sizes", [])
    if not sizes:
        return {"size": "N/A", "confidence": 0, "note": "No size data"}

    numeric = all(s.replace(".", "").isdigit() for s in sizes)
    brand_adj = BRAND_SIZE_ADJ.get(product.get("brand"), 0.0)

    if numeric:
        # bottoms / shoes
        cat = product.get("category", "").lower()
        if cat == "shoes":
            base = profile.get("shoe_size") or 8
        else:
            waist = profile.get("waist_cm") or 76
            base = round(waist / 2.54)  # cm -> inches approx
        target = base + brand_adj
        best = min(sizes, key=lambda s: abs(float(s) - target))
        conf = round(max(60, 95 - abs(float(best) - target) * 10), 1)
        return {"size": best, "confidence": conf,
                "note": f"Based on your measurements and {product['brand']}'s fit"}
    else:
        # letter sizes
        order = ["XS", "S", "M", "L", "XL", "XXL"]
        bust = profile.get("bust_cm") or 88
        if bust < 82:
            idx = 0
        elif bust < 88:
            idx = 1
        elif bust < 94:
            idx = 2
        elif bust < 100:
            idx = 3
        else:
            idx = 4
        idx = max(0, min(len(order) - 1, idx + int(round(brand_adj))))
        target = order[idx]
        best = target if target in sizes else sizes[len(sizes) // 2]
        return {"size": best, "confidence": 88.0,
                "note": f"Based on your bust measurement and {product['brand']}'s size chart"}


# =============== AUTH ROUTES ================
@api.post("/auth/register")
async def register(body: UserRegister):
    existing = await db.users.find_one({"email": body.email.lower()})
    if existing:
        raise HTTPException(400, "Email already registered")
    user_id = str(uuid.uuid4())
    doc = {
        "id": user_id,
        "email": body.email.lower(),
        "name": body.name,
        "password": hash_pw(body.password),
        "role": "user",
        "body_profile": BodyProfile().model_dump(),
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    token = make_token(user_id, "user")
    doc.pop("password"); doc.pop("_id", None)
    return {"token": token, "user": doc}


@api.post("/auth/login")
async def login(body: UserLogin):
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not verify_pw(body.password, user["password"]):
        raise HTTPException(401, "Invalid credentials")
    token = make_token(user["id"], user.get("role", "user"))
    user.pop("password"); user.pop("_id", None)
    return {"token": token, "user": user}


@api.get("/auth/me")
async def me(user: dict = Depends(current_user)):
    return user


@api.put("/auth/profile")
async def update_profile(profile: BodyProfile, user: dict = Depends(current_user)):
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"body_profile": profile.model_dump()}}
    )
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password": 0})
    return updated


# =============== PRODUCT ROUTES ================
async def _get_optional_user(authorization: Optional[str] = Header(None)) -> Optional[dict]:
    if not authorization:
        return None
    try:
        return await current_user(authorization)
    except HTTPException:
        return None


@api.get("/products")
async def list_products(
    q: Optional[str] = None,
    category: Optional[str] = None,
    brand: Optional[str] = None,
    tag: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    sort: Optional[str] = None,
    limit: int = 50,
    user: Optional[dict] = Depends(_get_optional_user),
):
    query: dict = {}
    if q:
        query["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"brand": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
        ]
    if category:
        query["category"] = category
    if brand:
        query["brand"] = brand
    if tag:
        query["tags"] = tag
    if min_price is not None or max_price is not None:
        pr = {}
        if min_price is not None: pr["$gte"] = min_price
        if max_price is not None: pr["$lte"] = max_price
        query["price"] = pr

    cursor = db.products.find(query, {"_id": 0}).limit(limit)
    items = await cursor.to_list(length=limit)

    if sort == "price_asc":
        items.sort(key=lambda x: x["price"])
    elif sort == "price_desc":
        items.sort(key=lambda x: -x["price"])

    for item in items:
        enrich_sustainability(item)

    if user:
        for item in items:
            item["ai"] = compute_confidence(user, item)
        if sort == "recommended":
            items.sort(key=lambda x: -x["ai"]["score"])
    return items


@api.get("/products/trending")
async def trending():
    items = await db.products.find({"tags": "trending"}, {"_id": 0}).to_list(20)
    if not items:
        items = await db.products.find({}, {"_id": 0}).limit(6).to_list(6)
    for item in items:
        enrich_sustainability(item)
    return items


@api.get("/products/{product_id}")
async def get_product(product_id: str, user: Optional[dict] = Depends(_get_optional_user)):
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    enrich_sustainability(p)
    if user:
        p["ai"] = compute_confidence(user, p)
        p["size_prediction"] = predict_size(user, p)
        # return risk hint if confidence is low
        conf = p["size_prediction"].get("confidence", 0)
        if conf < 60 and p.get("sizes"):
            cur = p["size_prediction"]["size"]
            sizes = p["sizes"]
            try:
                idx = sizes.index(cur)
                p["return_risk"] = {
                    "level": "high" if conf < 45 else "medium",
                    "message": f"Fit confidence is only {conf}%. Consider {sizes[idx-1]} (down) or {sizes[idx+1]} (up).",
                    "size_down": sizes[idx-1] if idx > 0 else None,
                    "size_up": sizes[idx+1] if idx < len(sizes)-1 else None,
                }
            except (ValueError, IndexError):
                p["return_risk"] = {
                    "level": "medium",
                    "message": f"Fit confidence is only {conf}%. Check the size chart before buying.",
                    "size_down": None, "size_up": None,
                }
    return p


@api.get("/products/{product_id}/alternatives")
async def alternatives(product_id: str, user: Optional[dict] = Depends(_get_optional_user)):
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    alts = await db.products.find(
        {"category": p["category"], "id": {"$ne": product_id}}, {"_id": 0}
    ).limit(6).to_list(6)
    for a in alts:
        enrich_sustainability(a)
    if user:
        for a in alts:
            a["ai"] = compute_confidence(user, a)
    return alts


# =============== RECOMMENDATIONS ================
@api.get("/recommendations")
async def recommendations(user: dict = Depends(current_user)):
    items = await db.products.find({}, {"_id": 0}).to_list(200)
    for item in items:
        enrich_sustainability(item)
        item["ai"] = compute_confidence(user, item)
    items.sort(key=lambda x: -x["ai"]["score"])
    return items[:12]


# =============== WISHLIST ================
@api.get("/wishlist")
async def get_wishlist(user: dict = Depends(current_user)):
    items = await db.wishlist.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)
    ids = [w["product_id"] for w in items]
    if not ids:
        return []
    products = await db.products.find({"id": {"$in": ids}}, {"_id": 0}).to_list(200)
    for p in products:
        p["ai"] = compute_confidence(user, p)
    return products


@api.post("/wishlist/{product_id}")
async def add_wishlist(product_id: str, user: dict = Depends(current_user)):
    exists = await db.wishlist.find_one({"user_id": user["id"], "product_id": product_id})
    if exists:
        return {"ok": True}
    await db.wishlist.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "product_id": product_id,
        "created_at": now_iso(),
    })
    # eco-A bonus
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if p:
        enrich_sustainability(p)
        if p.get("eco_rating") == "A":
            await _award_coins(user["id"], 5, f"Eco-A wishlist ({p['name']})")
    return {"ok": True}


@api.delete("/wishlist/{product_id}")
async def remove_wishlist(product_id: str, user: dict = Depends(current_user)):
    await db.wishlist.delete_one({"user_id": user["id"], "product_id": product_id})
    return {"ok": True}


# =============== CLOSET ================
class ClosetItem(BaseModel):
    product_id: str
    note: Optional[str] = None


@api.get("/closet")
async def get_closet(user: dict = Depends(current_user)):
    items = await db.closet.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)
    ids = [c["product_id"] for c in items]
    products = await db.products.find({"id": {"$in": ids}}, {"_id": 0}).to_list(200) if ids else []
    return products


@api.post("/closet")
async def add_closet(body: ClosetItem, user: dict = Depends(current_user)):
    exists = await db.closet.find_one({"user_id": user["id"], "product_id": body.product_id})
    if exists:
        return {"ok": True}
    await db.closet.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "product_id": body.product_id,
        "note": body.note,
        "created_at": now_iso(),
    })
    return {"ok": True}


@api.delete("/closet/{product_id}")
async def remove_closet(product_id: str, user: dict = Depends(current_user)):
    await db.closet.delete_one({"user_id": user["id"], "product_id": product_id})
    return {"ok": True}


# =============== SIZE FEEDBACK ================
@api.post("/size-feedback")
async def size_feedback(body: SizeFeedback, user: dict = Depends(current_user)):
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "product_id": body.product_id,
        "size": body.size,
        "fit": body.fit,
        "created_at": now_iso(),
    }
    await db.size_feedback.insert_one(doc)
    return {"ok": True}


# =============== COMPARE ================
@api.post("/compare")
async def compare(body: dict, user: Optional[dict] = Depends(_get_optional_user)):
    ids = body.get("product_ids", [])
    products = await db.products.find({"id": {"$in": ids}}, {"_id": 0}).to_list(10)
    if user:
        for p in products:
            p["ai"] = compute_confidence(user, p)
            p["size_prediction"] = predict_size(user, p)
    return products


# =============== AI CHAT (Streaming SSE) ================
@api.post("/chat")
async def chat(body: ChatMessage, user: dict = Depends(current_user)):
    from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone

    session_id = body.session_id or f"user-{user['id']}"
    profile = user.get("body_profile", {}) or {}

    # gather quick product context
    products = await db.products.find({}, {"_id": 0}).limit(30).to_list(30)
    product_lines = "\n".join(
        f"- {p['name']} by {p['brand']} ({p['category']}, ₹{p['price']}) tags: {', '.join(p.get('tags', []))}"
        for p in products
    )

    system = f"""You are FitAI Stylist, a friendly, knowledgeable AI fashion assistant.
User profile:
- Name: {user.get('name')}
- Gender: {profile.get('gender') or 'unspecified'}
- Style prefs: {', '.join(profile.get('style_prefs') or []) or 'not set'}
- Fav colors: {', '.join(profile.get('fav_colors') or []) or 'not set'}
- Fav brands: {', '.join(profile.get('fav_brands') or []) or 'not set'}

Available catalog (sample):
{product_lines}

Give crisp, confidence-inducing style advice. Reference specific products from the catalog when relevant.
Keep responses to 2-4 short paragraphs. Use plain text (no markdown headers)."""

    llm = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=system,
    ).with_model("anthropic", "claude-sonnet-5")

    # persist user message
    await db.chat_messages.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "session_id": session_id,
        "role": "user",
        "content": body.message,
        "created_at": now_iso(),
    })

    async def event_gen():
        buffer = []
        try:
            async for ev in llm.stream_message(UserMessage(text=body.message)):
                if isinstance(ev, TextDelta):
                    buffer.append(ev.content)
                    yield f"data: {ev.content}\n\n"
                elif isinstance(ev, StreamDone):
                    break
        except Exception as e:
            log.exception("LLM error")
            yield f"data: [Sorry, I had trouble responding. {str(e)[:80]}]\n\n"
        finally:
            full = "".join(buffer)
            if full:
                await db.chat_messages.insert_one({
                    "id": str(uuid.uuid4()),
                    "user_id": user["id"],
                    "session_id": session_id,
                    "role": "assistant",
                    "content": full,
                    "created_at": now_iso(),
                })
            yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@api.get("/chat/history")
async def chat_history(session_id: Optional[str] = None, user: dict = Depends(current_user)):
    q: dict = {"user_id": user["id"]}
    if session_id:
        q["session_id"] = session_id
    msgs = await db.chat_messages.find(q, {"_id": 0}).sort("created_at", 1).limit(100).to_list(100)
    return msgs


# =============== ADMIN ================
@api.get("/admin/stats")
async def admin_stats(user: dict = Depends(require_admin)):
    users_count = await db.users.count_documents({})
    products_count = await db.products.count_documents({})
    wishlist_count = await db.wishlist.count_documents({})
    closet_count = await db.closet.count_documents({})
    chat_count = await db.chat_messages.count_documents({"role": "user"})

    by_cat = await db.products.aggregate([
        {"$group": {"_id": "$category", "count": {"$sum": 1}}}
    ]).to_list(20)

    top_wish = await db.wishlist.aggregate([
        {"$group": {"_id": "$product_id", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 5},
    ]).to_list(5)

    top_products = []
    for t in top_wish:
        p = await db.products.find_one({"id": t["_id"]}, {"_id": 0})
        if p:
            top_products.append({"product": p, "wishlist_count": t["count"]})

    return {
        "users": users_count,
        "products": products_count,
        "wishlists": wishlist_count,
        "closet_items": closet_count,
        "chat_messages": chat_count,
        "by_category": [{"category": r["_id"], "count": r["count"]} for r in by_cat],
        "top_wishlisted": top_products,
    }


@api.get("/admin/users")
async def admin_users(user: dict = Depends(require_admin)):
    users = await db.users.find({}, {"_id": 0, "password": 0}).sort("created_at", -1).limit(100).to_list(100)
    return users


# =============== DIGITAL TWIN (Nano Banana) ================
async def _generate_image(prompt: str, ref_b64: Optional[str] = None) -> Optional[str]:
    """Returns base64 png data (no prefix). None on failure."""
    from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"twin-{uuid.uuid4()}",
            system_message="You are an expert fashion visual AI.",
        ).with_model("gemini", "gemini-3.1-flash-image-preview").with_params(modalities=["image", "text"])

        msg = UserMessage(text=prompt, file_contents=[ImageContent(ref_b64)] if ref_b64 else None)
        _text, images = await chat.send_message_multimodal_response(msg)
        if images:
            return images[0]["data"]
    except Exception as e:
        log.exception(f"Image gen failed: {e}")
    return None


async def _fetch_url_bytes_b64(url: str) -> Optional[str]:
    try:
        r = _req.get(url, timeout=10, headers={"User-Agent": "Mozilla/5.0"})
        if r.status_code == 200:
            return base64.b64encode(r.content).decode()
    except Exception:
        pass
    return None


@api.post("/twin/selfie")
async def upload_selfie(file: UploadFile = File(...), user: dict = Depends(current_user)):
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(400, "Image too large (max 5MB)")
    b64 = base64.b64encode(data).decode()
    await db.users.update_one({"id": user["id"]}, {"$set": {"selfie_b64": b64}})
    return {"ok": True}


@api.delete("/twin/selfie")
async def delete_selfie(user: dict = Depends(current_user)):
    await db.users.update_one({"id": user["id"]}, {"$unset": {"selfie_b64": ""}})
    return {"ok": True}


@api.post("/twin/avatar")
async def generate_avatar(user: dict = Depends(current_user)):
    """Generate a stylized AI avatar from body profile (no selfie needed)."""
    profile = user.get("body_profile", {}) or {}
    gender = profile.get("gender") or "person"
    height = profile.get("height_cm") or 165
    style = ", ".join(profile.get("style_prefs") or []) or "modern casual"
    prompt = (
        f"Full-body fashion illustration of a young {gender} model, "
        f"~{int(height)}cm tall, {style} style, neutral pose facing camera, "
        "plain minimalist studio background, editorial fashion magazine aesthetic, "
        "soft natural lighting, high detail, no clothing branding."
    )
    img_b64 = await _generate_image(prompt)
    if not img_b64:
        raise HTTPException(502, "Avatar generation failed")
    await db.users.update_one({"id": user["id"]}, {"$set": {"avatar_b64": img_b64}})
    return {"image": f"data:image/png;base64,{img_b64}"}


@api.get("/twin/avatar")
async def get_avatar(user: dict = Depends(current_user)):
    u = await db.users.find_one({"id": user["id"]}, {"_id": 0, "avatar_b64": 1, "selfie_b64": 1})
    return {
        "has_avatar": bool(u.get("avatar_b64")),
        "has_selfie": bool(u.get("selfie_b64")),
        "avatar": f"data:image/png;base64,{u['avatar_b64']}" if u.get("avatar_b64") else None,
    }


@api.post("/twin/tryon/{product_id}")
async def try_on(product_id: str, use_selfie: bool = False, user: dict = Depends(current_user)):
    """Composite product onto user's avatar or selfie."""
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")

    u = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    person_b64 = u.get("selfie_b64") if use_selfie else u.get("avatar_b64")
    if not person_b64:
        raise HTTPException(400, "Generate an avatar or upload a selfie first")

    # Fetch product image
    product_b64 = await _fetch_url_bytes_b64(p["image"])

    prompt = (
        f"Take the person in the reference image and dress them in this {p['category'].lower()}: "
        f"a {', '.join(p.get('colors', ['neutral'])[:1])} {p['name']} by {p['brand']}. "
        "Keep the person's face, hair, and body proportions identical. "
        "Realistic fashion photography, studio lighting, natural garment drape, no logo alteration."
    )

    ref = person_b64
    if product_b64:
        # if we have both images, prompt with both by concatenating context. Nano Banana takes 1 ref image well; prioritise person.
        prompt = (
            f"Dress the person in the reference image with this garment: {p['name']} "
            f"({p['category']}, {p['brand']}, color {p.get('colors', ['neutral'])[0]}). "
            "Preserve the person's face, hair, skin tone, and pose exactly. "
            "Realistic fashion photo, studio background, natural drape."
        )

    img_b64 = await _generate_image(prompt, ref_b64=ref)
    if not img_b64:
        raise HTTPException(502, "Try-on generation failed. Try again in a moment.")

    # persist
    await db.tryons.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "product_id": product_id,
        "image_b64": img_b64,
        "created_at": now_iso(),
    })
    return {"image": f"data:image/png;base64,{img_b64}"}


# =============== OUTFIT / LOOKS ================
class LookIn(BaseModel):
    name: str
    product_ids: List[str]
    occasion: Optional[str] = None


@api.post("/looks")
async def create_look(body: LookIn, user: dict = Depends(current_user)):
    if not body.product_ids:
        raise HTTPException(400, "A look needs at least one item")
    doc = {
        "id": str(uuid.uuid4()),
        "share_id": str(uuid.uuid4()).replace("-", "")[:12],
        "user_id": user["id"],
        "name": body.name,
        "product_ids": body.product_ids,
        "occasion": body.occasion,
        "caption": None,
        "created_at": now_iso(),
    }
    await db.looks.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.get("/looks")
async def list_looks(user: dict = Depends(current_user)):
    looks = await db.looks.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    all_ids = list({pid for l in looks for pid in l["product_ids"]})
    prods = await db.products.find({"id": {"$in": all_ids}}, {"_id": 0}).to_list(200) if all_ids else []
    pmap = {p["id"]: p for p in prods}
    for l in looks:
        l["items"] = [pmap[pid] for pid in l["product_ids"] if pid in pmap]
    return looks


@api.get("/looks/{look_id}")
async def get_look(look_id: str, user: dict = Depends(current_user)):
    l = await db.looks.find_one({"id": look_id, "user_id": user["id"]}, {"_id": 0})
    if not l:
        raise HTTPException(404, "Look not found")
    prods = await db.products.find({"id": {"$in": l["product_ids"]}}, {"_id": 0}).to_list(20)
    pmap = {p["id"]: p for p in prods}
    l["items"] = [pmap[pid] for pid in l["product_ids"] if pid in pmap]
    return l


@api.delete("/looks/{look_id}")
async def delete_look(look_id: str, user: dict = Depends(current_user)):
    await db.looks.delete_one({"id": look_id, "user_id": user["id"]})
    return {"ok": True}


@api.post("/looks/{look_id}/caption")
async def caption_look(look_id: str, user: dict = Depends(current_user)):
    """Generate a stylist caption for the look with Claude."""
    from emergentintegrations.llm.chat import LlmChat, UserMessage

    l = await db.looks.find_one({"id": look_id, "user_id": user["id"]}, {"_id": 0})
    if not l:
        raise HTTPException(404, "Look not found")
    prods = await db.products.find({"id": {"$in": l["product_ids"]}}, {"_id": 0}).to_list(20)
    if not prods:
        raise HTTPException(400, "No products in this look")

    items = "; ".join(f"{p['name']} by {p['brand']} ({p['category']})" for p in prods)
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"caption-{look_id}",
        system_message="You are a chic fashion editor. Write short, evocative outfit captions.",
    ).with_model("anthropic", "claude-sonnet-5")

    msg = UserMessage(text=(
        f"Write a 2-sentence stylist caption for this outfit named '{l['name']}' "
        f"{'(occasion: ' + l['occasion'] + ')' if l.get('occasion') else ''}. "
        f"Items: {items}. Make it confident and Instagram-worthy."
    ))
    resp = await chat.send_message(msg)
    caption = (resp.text if hasattr(resp, "text") else str(resp)).strip()
    await db.looks.update_one({"id": look_id}, {"$set": {"caption": caption}})
    return {"caption": caption}


# =============== MARKETPLACE INGEST ================
class IngestIn(BaseModel):
    url: str


def _guess_category(text: str) -> str:
    t = text.lower()
    if any(k in t for k in ["shoe", "sneaker", "sandal", "boot", "loafer"]):
        return "Shoes"
    if any(k in t for k in ["dress", "gown"]):
        return "Dresses"
    if any(k in t for k in ["jean", "pant", "trouser", "chino", "cargo", "skirt", "short"]):
        return "Bottoms"
    if any(k in t for k in ["jacket", "coat", "blazer", "bomber"]):
        return "Outerwear"
    if any(k in t for k in ["bag", "belt", "watch", "sunglass", "wallet", "cap", "hat", "scarf"]):
        return "Accessories"
    return "Tops"


def _guess_brand(text: str) -> str:
    known = ["Nike", "Adidas", "Zara", "H&M", "Uniqlo", "Levi's", "Puma", "Reebok",
             "Mango", "Coach", "Gucci", "Dickies", "Urban Outfitters", "Ralph Lauren",
             "Tommy Hilfiger", "Roadster", "HRX", "Wrogn", "Highlander", "Louis Philippe"]
    for b in known:
        if b.lower() in text.lower():
            return b
    return "Marketplace"


async def _scrape_product(url: str) -> dict:
    """Try to scrape a product page. Returns partial dict; caller fills gaps via LLM."""
    result = {"source_url": url}
    try:
        r = _req.get(url, timeout=8, headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                          "(KHTML, like Gecko) Chrome/121 Safari/537.36",
            "Accept-Language": "en-US,en;q=0.9",
        })
        if r.status_code != 200:
            return result
        soup = BeautifulSoup(r.text, "lxml")

        # title
        title = None
        og_title = soup.find("meta", property="og:title")
        if og_title and og_title.get("content"):
            title = og_title["content"]
        else:
            t = soup.find("title")
            title = t.get_text(strip=True) if t else None
        result["name"] = (title or "").split("|")[0].split(" - ")[0].strip()[:120]

        # image
        og_img = soup.find("meta", property="og:image")
        if og_img and og_img.get("content"):
            result["image"] = og_img["content"]
        else:
            img = soup.find("img")
            if img and img.get("src"):
                result["image"] = img["src"]

        # description
        og_desc = soup.find("meta", property="og:description") or soup.find("meta", attrs={"name": "description"})
        if og_desc and og_desc.get("content"):
            result["description"] = og_desc["content"][:400]

        # price hunt
        text = soup.get_text(" ", strip=True)
        m = re.search(r"[₹$€£]\s?([0-9][0-9,]{2,})", text)
        if m:
            try:
                result["price"] = float(m.group(1).replace(",", ""))
            except ValueError:
                pass
    except Exception as e:
        log.warning(f"scrape failed: {e}")
    return result


async def _enrich_with_llm(url: str, scraped: dict) -> dict:
    """Fill missing product fields using Claude, guided by whatever we scraped + URL slug."""
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    import json as _json

    slug_hint = url.rsplit("/", 1)[-1].replace("-", " ").replace("_", " ")[:120]
    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"ingest-{uuid.uuid4()}",
        system_message=(
            "You extract structured fashion product data. Reply with ONLY valid minified JSON, "
            "no prose, no code fences."
        ),
    ).with_model("anthropic", "claude-sonnet-5")

    prompt = (
        f"URL: {url}\n"
        f"Scraped title: {scraped.get('name') or slug_hint}\n"
        f"Scraped description: {scraped.get('description') or ''}\n"
        f"Scraped price: {scraped.get('price') or ''}\n\n"
        'Return JSON with keys: name (short 3-6 words), brand, category '
        '(one of Tops, Bottoms, Dresses, Outerwear, Shoes, Accessories), '
        'price (INR integer, estimate if unknown), '
        'sizes (array of strings, use ["XS","S","M","L","XL"] for apparel or ["6","7","8","9","10"] for shoes '
        'or ["One Size"] for accessories), '
        'colors (array of 1-3 color words), '
        'tags (array of 2-4 style tags), '
        'gender (one of women, men, unisex), '
        'description (1 sentence, chic).'
    )
    try:
        resp = await chat.send_message(UserMessage(text=prompt))
        raw = (resp.text if hasattr(resp, "text") else str(resp)).strip()
        # strip code fences if any
        raw = re.sub(r"^```(?:json)?\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw)
        data = _json.loads(raw)
        return data
    except Exception as e:
        log.warning(f"LLM enrich failed: {e}")
        # basic fallback
        return {
            "name": scraped.get("name") or slug_hint.title() or "Marketplace Item",
            "brand": _guess_brand(scraped.get("name", "") + " " + url),
            "category": _guess_category(scraped.get("name", "") + " " + url),
            "price": scraped.get("price") or 1999,
            "sizes": ["S", "M", "L"],
            "colors": ["Neutral"],
            "tags": ["marketplace"],
            "gender": "unisex",
            "description": scraped.get("description") or "Marketplace-sourced piece.",
        }


@api.post("/admin/ingest")
async def ingest_product(body: IngestIn, admin: dict = Depends(require_admin)):
    scraped = await _scrape_product(body.url)
    enriched = await _enrich_with_llm(body.url, scraped)

    doc = {
        "id": str(uuid.uuid4()),
        "name": enriched.get("name") or "Marketplace Item",
        "brand": enriched.get("brand") or "Marketplace",
        "category": enriched.get("category") or "Tops",
        "price": int(enriched.get("price") or scraped.get("price") or 1999),
        "currency": "INR",
        "image": scraped.get("image") or "https://images.unsplash.com/photo-1520975922284-4c31af5b5cdd?w=800",
        "sizes": enriched.get("sizes") or ["S", "M", "L"],
        "colors": enriched.get("colors") or ["Neutral"],
        "tags": (enriched.get("tags") or []) + ["marketplace"],
        "gender": enriched.get("gender") or "unisex",
        "description": enriched.get("description") or "",
        "source_url": body.url,
        "created_at": now_iso(),
    }
    await db.products.insert_one(doc)
    doc.pop("_id", None)
    return doc


# =============== VOICE (Whisper) ================
@api.post("/voice/transcribe")
async def voice_transcribe(file: UploadFile = File(...), user: dict = Depends(current_user)):
    from emergentintegrations.llm.openai import OpenAISpeechToText

    raw = await file.read()
    if len(raw) > 25 * 1024 * 1024:
        raise HTTPException(400, "Audio too large (max 25MB)")

    buf = io.BytesIO(raw)
    # openai infers content-type from filename ext
    ext = (file.filename or "audio.webm").rsplit(".", 1)[-1].lower()
    if ext not in ("mp3", "mp4", "mpeg", "mpga", "m4a", "wav", "webm"):
        ext = "webm"
    buf.name = f"clip.{ext}"

    stt = OpenAISpeechToText(api_key=EMERGENT_LLM_KEY)
    try:
        resp = await stt.transcribe(file=buf, model="whisper-1", response_format="json")
        text = resp.text if hasattr(resp, "text") else str(resp)
        return {"text": text}
    except Exception as e:
        log.exception("whisper failed")
        raise HTTPException(502, f"Transcription failed: {str(e)[:120]}")


# =============== OCCASION PLANNER ================
class OccasionPlanIn(BaseModel):
    occasion: str
    budget: Optional[int] = None


@api.post("/plan")
async def occasion_plan(body: OccasionPlanIn, user: dict = Depends(current_user)):
    """Assemble an outfit for a given occasion using closet + shop suggestions."""
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    import json as _json

    closet_docs = await db.closet.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)
    closet_ids = [c["product_id"] for c in closet_docs]
    closet = await db.products.find({"id": {"$in": closet_ids}}, {"_id": 0}).to_list(200) if closet_ids else []
    all_shop = await db.products.find({}, {"_id": 0}).to_list(300)
    for p in closet + all_shop:
        enrich_sustainability(p)

    profile = user.get("body_profile", {}) or {}

    def _p_line(p):
        return f'{p["id"]}|{p["name"]}|{p["brand"]}|{p["category"]}|{",".join(p.get("colors",[])[:2])}|₹{p["price"]}'

    closet_list = "\n".join(_p_line(p) for p in closet) or "(empty)"
    shop_list = "\n".join(_p_line(p) for p in all_shop if p["id"] not in closet_ids)

    budget_line = f"Total budget for new items: ₹{body.budget}." if body.budget else "No hard budget."

    prompt = (
        f"Assemble an outfit for the occasion: '{body.occasion}'.\n"
        f"User style prefs: {', '.join(profile.get('style_prefs') or []) or 'not set'}. "
        f"Gender: {profile.get('gender') or 'unspecified'}. "
        f"Fav colors: {', '.join(profile.get('fav_colors') or []) or 'none'}.\n"
        f"{budget_line}\n\n"
        f"CLOSET (id|name|brand|category|colors|price):\n{closet_list}\n\n"
        f"SHOP (id|name|brand|category|colors|price):\n{shop_list}\n\n"
        "Pick 1-3 items already in the closet that fit the occasion. "
        "Then suggest 1-3 items from SHOP that complete the look. "
        "Return ONLY minified JSON like: "
        '{"closet_ids":[...],"suggestion_ids":[...],"style_note":"one sentence rationale"}. '
        "Do NOT invent IDs. If closet is empty, closet_ids can be []."
    )

    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=f"plan-{user['id']}",
        system_message="You are a decisive fashion stylist. Reply with only compact JSON, no markdown fences.",
    ).with_model("anthropic", "claude-sonnet-5")

    try:
        resp = await chat.send_message(UserMessage(text=prompt))
        raw = (resp.text if hasattr(resp, "text") else str(resp)).strip()
        raw = re.sub(r"^```(?:json)?\s*", "", raw)
        raw = re.sub(r"\s*```$", "", raw)
        data = _json.loads(raw)
    except Exception as e:
        log.exception("occasion plan LLM failed")
        raise HTTPException(502, "Planner unavailable")

    closet_map = {p["id"]: p for p in closet}
    shop_map = {p["id"]: p for p in all_shop}
    picked_closet = [closet_map[i] for i in (data.get("closet_ids") or []) if i in closet_map]
    picked_shop = [shop_map[i] for i in (data.get("suggestion_ids") or []) if i in shop_map]

    return {
        "occasion": body.occasion,
        "style_note": data.get("style_note", ""),
        "closet": picked_closet,
        "suggestions": picked_shop,
    }


# =============== PUBLIC SHARE LOOK ================
@api.get("/public/looks/{share_id}")
async def public_look(share_id: str):
    l = await db.looks.find_one({"share_id": share_id}, {"_id": 0, "user_id": 0})
    if not l:
        raise HTTPException(404, "Look not found")
    prods = await db.products.find({"id": {"$in": l["product_ids"]}}, {"_id": 0}).to_list(20)
    for p in prods:
        enrich_sustainability(p)
    pmap = {p["id"]: p for p in prods}
    l["items"] = [pmap[pid] for pid in l["product_ids"] if pid in pmap]
    # owner name (public)
    owner = await db.users.find_one({"id": (await db.looks.find_one({"share_id": share_id}))["user_id"]}, {"_id": 0, "name": 1})
    l["owner_name"] = owner["name"] if owner else "A FitAI user"
    return l


# =============== BAG / CART ================
@api.get("/bag")
async def get_bag(user: dict = Depends(current_user)):
    items = await db.bag.find({"user_id": user["id"]}, {"_id": 0}).to_list(200)
    ids = [b["product_id"] for b in items]
    prods = await db.products.find({"id": {"$in": ids}}, {"_id": 0}).to_list(200) if ids else []
    pmap = {p["id"]: enrich_sustainability(p) for p in prods}
    return [{
        **b, "product": pmap.get(b["product_id"])
    } for b in items if b["product_id"] in pmap]


@api.post("/bag/{product_id}")
async def add_bag(product_id: str, size: Optional[str] = None, user: dict = Depends(current_user)):
    existing = await db.bag.find_one({"user_id": user["id"], "product_id": product_id})
    if existing:
        return {"ok": True}
    await db.bag.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "product_id": product_id,
        "size": size,
        "created_at": now_iso(),
    })
    return {"ok": True}


@api.delete("/bag/{product_id}")
async def remove_bag(product_id: str, user: dict = Depends(current_user)):
    await db.bag.delete_one({"user_id": user["id"], "product_id": product_id})
    return {"ok": True}


# =============== AVATAR WIZARD (multi-photo) ================
class BodyConfig(BaseModel):
    body_type: Optional[str] = None      # Slim/Lean/Average/Athletic/Rectangle/Trapezoid/InvertedTriangle/Muscular/Stocky/Round/PlusSize
    body_size: Optional[str] = None       # Small/Medium/Large
    height_cm: Optional[int] = None
    face_settings: Optional[dict] = None  # {face_width, jawline, cheekbones, nose_width, eye_size, mouth_width}


@api.post("/avatar/photos/{kind}")
async def upload_avatar_photo(kind: str, file: UploadFile = File(...), user: dict = Depends(current_user)):
    """kind: face | full_body | side | back"""
    if kind not in ("face", "full_body", "side", "back"):
        raise HTTPException(400, "Invalid photo kind")
    data = await file.read()
    if len(data) > 5 * 1024 * 1024:
        raise HTTPException(400, "Image too large (max 5MB)")
    b64 = base64.b64encode(data).decode()
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {f"avatar_photos.{kind}": b64}}
    )
    return {"ok": True, "kind": kind}


@api.get("/avatar/status")
async def avatar_status(user: dict = Depends(current_user)):
    u = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    photos = u.get("avatar_photos") or {}
    return {
        "photos": {k: bool(photos.get(k)) for k in ("face", "full_body", "side", "back")},
        "body_config": u.get("body_config"),
        "avatar": f"data:image/png;base64,{u['avatar_b64']}" if u.get("avatar_b64") else None,
        "variants": [
            {"pose": v["pose"], "image": f"data:image/png;base64,{v['image_b64']}"}
            for v in (u.get("avatar_variants") or [])
        ],
    }


@api.post("/avatar/config")
async def save_body_config(cfg: BodyConfig, user: dict = Depends(current_user)):
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"body_config": cfg.model_dump()}}
    )
    return {"ok": True}


@api.post("/avatar/build")
async def build_avatar(cfg: BodyConfig, user: dict = Depends(current_user)):
    """Generate a stylized personalized avatar using uploaded photos + body config."""
    u = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    photos = u.get("avatar_photos") or {}
    profile = u.get("body_profile") or {}
    gender = profile.get("gender") or "person"
    body_type = cfg.body_type or "average"
    body_size = cfg.body_size or "medium"
    height = cfg.height_cm or profile.get("height_cm") or 170

    ref_b64 = photos.get("face") or photos.get("full_body")
    if not ref_b64:
        raise HTTPException(400, "Upload at least a face or full-body photo first")

    prompt = (
        f"Create a clean, full-body fashion mannequin avatar rendered in a soft studio look. "
        f"Match the person's face, hair, and skin tone from the reference photo. "
        f"Body type: {body_type}. Body size: {body_size}. Approximate height: {height}cm. "
        f"Wearing plain neutral fitted base layer (grey tee + shorts). "
        f"Front-facing, arms slightly out. Plain white studio background, soft top lighting, "
        f"editorial fashion catalog aesthetic. No text, no logos."
    )
    img = await _generate_image(prompt, ref_b64=ref_b64)
    if not img:
        raise HTTPException(502, "Avatar generation failed")

    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"avatar_b64": img, "body_config": cfg.model_dump()}}
    )
    return {"image": f"data:image/png;base64,{img}"}


# =============== BAG TRY-ON WITH POSES ================
POSES = {
    "front": "front-facing, arms slightly out, confident stance",
    "side": "profile side view, one arm on hip",
    "back": "back view showing garment silhouette from behind",
    "walking": "mid-stride walking pose captured like a candid street style photo",
    "posing": "high-fashion editorial pose, one leg forward, gaze off-camera",
    "casual": "casual leaning pose against invisible wall, hands in pockets",
}


class BagTryOnIn(BaseModel):
    product_id: str
    pose: str = "front"


@api.post("/tryon/bag")
async def bag_tryon(body: BagTryOnIn, user: dict = Depends(current_user)):
    p = await db.products.find_one({"id": body.product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    u = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    ref = u.get("avatar_b64")
    if not ref:
        raise HTTPException(400, "Build your avatar first")

    pose_desc = POSES.get(body.pose, POSES["front"])
    color = (p.get("colors") or ["neutral"])[0]
    prompt = (
        f"Take the person in the reference image and dress them in this garment: "
        f"a {color} {p['name']} by {p['brand']} ({p['category']}). "
        f"Preserve the person's face, hair, skin tone and body proportions exactly. "
        f"Pose: {pose_desc}. Realistic fashion photography, studio lighting, "
        f"natural garment drape, neutral background."
    )
    img = await _generate_image(prompt, ref_b64=ref)
    if not img:
        raise HTTPException(502, "Try-on failed")

    await db.tryons.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "product_id": body.product_id,
        "pose": body.pose,
        "image_b64": img,
        "created_at": now_iso(),
    })
    return {"image": f"data:image/png;base64,{img}", "pose": body.pose}


# =============== STYLE SCORE / STREAK ================
class StyleLogIn(BaseModel):
    product_ids: List[str]
    date: Optional[str] = None  # YYYY-MM-DD; defaults to today (UTC)
    note: Optional[str] = None


def _score_outfit(products: List[dict]) -> dict:
    if not products:
        return {"score": 0, "breakdown": {"style": 0, "sustainability": 0, "cohesion": 0}}
    # Sustainability average
    eco = sum(p.get("eco_score", 50) for p in products) / len(products)
    # Style: 60 base + bonus for having top+bottom+shoes categories
    cats = {p.get("category") for p in products}
    cohesion = 40 + min(50, len(cats) * 15)
    style_base = 60 + min(30, len(products) * 5)
    total = round(style_base * 0.4 + eco * 0.35 + cohesion * 0.25, 1)
    return {
        "score": total,
        "breakdown": {
            "style": round(style_base, 1),
            "sustainability": round(eco, 1),
            "cohesion": round(cohesion, 1),
        },
    }


@api.post("/style-score/log")
async def log_style(body: StyleLogIn, user: dict = Depends(current_user)):
    date = body.date or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    prods = await db.products.find({"id": {"$in": body.product_ids}}, {"_id": 0}).to_list(20)
    for p in prods:
        enrich_sustainability(p)
    rating = _score_outfit(prods)
    doc = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "date": date,
        "product_ids": body.product_ids,
        "note": body.note,
        "score": rating["score"],
        "breakdown": rating["breakdown"],
        "created_at": now_iso(),
    }
    # upsert per (user, date)
    await db.style_logs.update_one(
        {"user_id": user["id"], "date": date},
        {"$set": doc}, upsert=True
    )
    # Award coins: base 10 + bonus based on score
    coins_earned = 10 + int(max(0, rating["score"] - 50) / 5)
    await _award_coins(user["id"], coins_earned, f"Outfit logged {date} (score {rating['score']})")
    return {**rating, "date": date, "coins_earned": coins_earned}


@api.get("/style-score/history")
async def style_history(user: dict = Depends(current_user)):
    logs = await db.style_logs.find({"user_id": user["id"]}, {"_id": 0}).sort("date", -1).limit(60).to_list(60)
    # compute streak (consecutive days ending today)
    from datetime import date as _date, timedelta as _td
    today = datetime.now(timezone.utc).date()
    dates = {l["date"] for l in logs}
    streak = 0
    d = today
    while d.strftime("%Y-%m-%d") in dates:
        streak += 1
        d = d - _td(days=1)
    avg = round(sum(l["score"] for l in logs) / len(logs), 1) if logs else 0
    return {
        "streak": streak,
        "avg_score": avg,
        "days_logged": len(logs),
        "history": logs,
    }


# =============== GROUP WISHLISTS ================
class GroupCreateIn(BaseModel):
    name: str
    occasion: Optional[str] = None


class GroupItemIn(BaseModel):
    product_id: str


class GroupReactionIn(BaseModel):
    product_id: str
    emoji: str


def _gen_code():
    import random, string
    return "".join(random.choices(string.ascii_uppercase + string.digits, k=6))


@api.post("/groups")
async def create_group(body: GroupCreateIn, user: dict = Depends(current_user)):
    code = _gen_code()
    while await db.groups.find_one({"code": code}):
        code = _gen_code()
    doc = {
        "id": str(uuid.uuid4()),
        "code": code,
        "name": body.name,
        "occasion": body.occasion,
        "owner_id": user["id"],
        "member_ids": [user["id"]],
        "items": [],       # [{product_id, added_by, added_at}]
        "reactions": [],   # [{product_id, user_id, user_name, emoji, at}]
        "comments": [],    # [{product_id, user_id, user_name, text, at}]
        "created_at": now_iso(),
    }
    await db.groups.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.get("/groups")
async def list_groups(user: dict = Depends(current_user)):
    gs = await db.groups.find(
        {"member_ids": user["id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return gs


@api.get("/groups/{group_id}")
async def get_group(group_id: str, user: dict = Depends(current_user)):
    g = await db.groups.find_one({"id": group_id, "member_ids": user["id"]}, {"_id": 0})
    if not g:
        raise HTTPException(404, "Not found or not a member")
    ids = [i["product_id"] for i in g["items"]]
    prods = await db.products.find({"id": {"$in": ids}}, {"_id": 0}).to_list(200) if ids else []
    pmap = {p["id"]: enrich_sustainability(p) for p in prods}
    g["items"] = [{**i, "product": pmap.get(i["product_id"])} for i in g["items"] if i["product_id"] in pmap]
    # members
    members = await db.users.find({"id": {"$in": g["member_ids"]}}, {"_id": 0, "id": 1, "name": 1}).to_list(50)
    g["members"] = members
    return g


@api.post("/groups/join/{code}")
async def join_group(code: str, user: dict = Depends(current_user)):
    g = await db.groups.find_one({"code": code.upper()})
    if not g:
        raise HTTPException(404, "Invalid code")
    if user["id"] not in g["member_ids"]:
        await db.groups.update_one({"id": g["id"]}, {"$push": {"member_ids": user["id"]}})
    return {"ok": True, "group_id": g["id"]}


@api.post("/groups/{group_id}/items")
async def add_group_item(group_id: str, body: GroupItemIn, user: dict = Depends(current_user)):
    g = await db.groups.find_one({"id": group_id, "member_ids": user["id"]})
    if not g:
        raise HTTPException(404, "Not a member")
    if any(i["product_id"] == body.product_id for i in g["items"]):
        return {"ok": True}
    await db.groups.update_one(
        {"id": group_id},
        {"$push": {"items": {"product_id": body.product_id, "added_by": user["id"], "at": now_iso()}}}
    )
    return {"ok": True}


@api.delete("/groups/{group_id}/items/{product_id}")
async def remove_group_item(group_id: str, product_id: str, user: dict = Depends(current_user)):
    g = await db.groups.find_one({"id": group_id, "member_ids": user["id"]})
    if not g:
        raise HTTPException(404, "Not a member")
    await db.groups.update_one(
        {"id": group_id},
        {"$pull": {"items": {"product_id": product_id}}}
    )
    return {"ok": True}


@api.post("/groups/{group_id}/react")
async def react(group_id: str, body: GroupReactionIn, user: dict = Depends(current_user)):
    g = await db.groups.find_one({"id": group_id, "member_ids": user["id"]})
    if not g:
        raise HTTPException(404, "Not a member")
    # remove previous reaction from this user on this product, then push new
    await db.groups.update_one(
        {"id": group_id},
        {"$pull": {"reactions": {"user_id": user["id"], "product_id": body.product_id}}}
    )
    await db.groups.update_one(
        {"id": group_id},
        {"$push": {"reactions": {
            "product_id": body.product_id, "user_id": user["id"],
            "user_name": user["name"], "emoji": body.emoji, "at": now_iso(),
        }}}
    )
    return {"ok": True}


class GroupCommentIn(BaseModel):
    product_id: str
    text: str


@api.post("/groups/{group_id}/comment")
async def group_comment(group_id: str, body: GroupCommentIn, user: dict = Depends(current_user)):
    g = await db.groups.find_one({"id": group_id, "member_ids": user["id"]})
    if not g:
        raise HTTPException(404, "Not a member")
    await db.groups.update_one(
        {"id": group_id},
        {"$push": {"comments": {
            "product_id": body.product_id, "user_id": user["id"],
            "user_name": user["name"], "text": body.text, "at": now_iso(),
        }}}
    )
    return {"ok": True}


# =============== WEATHER-AWARE FEED ================
def _climate_tags(temp_c: float, precipitation: float, wind_kph: float) -> List[str]:
    tags = []
    if temp_c >= 28:
        tags += ["summer", "light", "breathable"]
    elif temp_c >= 18:
        tags += ["transitional", "layering"]
    elif temp_c >= 10:
        tags += ["cozy", "layering"]
    else:
        tags += ["winter", "cozy", "warm"]
    if precipitation > 0.2:
        tags += ["rain-ready"]
    if wind_kph > 25:
        tags += ["outerwear"]
    return tags


@api.get("/weather/feed")
async def weather_feed(lat: float, lon: float, user: dict = Depends(current_user)):
    """Free Open-Meteo API, no key required. Falls back to a sensible default on error."""
    weather = {"temp_c": None, "precipitation": 0, "wind_kph": 0, "source": "unknown"}
    try:
        r = _req.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": lat, "longitude": lon,
                "current": "temperature_2m,precipitation,wind_speed_10m",
                "timezone": "auto",
            },
            timeout=6,
        )
        if r.status_code == 200:
            body = r.json()
            if not body.get("error"):
                cur = body.get("current") or {}
                if cur.get("temperature_2m") is not None:
                    weather = {
                        "temp_c": cur.get("temperature_2m"),
                        "precipitation": cur.get("precipitation") or 0,
                        "wind_kph": cur.get("wind_speed_10m") or 0,
                        "source": "open-meteo",
                    }
    except Exception as e:
        log.warning(f"weather fetch failed: {e}")

    # Fallback default when live data is unavailable
    if weather.get("temp_c") is None:
        # Rough seasonal estimate for the northern hemisphere (India-centric MVP default)
        month = datetime.now(timezone.utc).month
        weather["temp_c"] = {12: 18, 1: 18, 2: 20, 3: 26, 4: 30, 5: 32, 6: 30, 7: 28, 8: 27, 9: 27, 10: 25, 11: 22}.get(month, 24)
        weather["source"] = "seasonal-estimate"

    tags = _climate_tags(
        weather.get("temp_c") or 22,
        weather.get("precipitation") or 0,
        weather.get("wind_kph") or 0,
    )

    items = await db.products.find({}, {"_id": 0}).to_list(300)
    for it in items:
        enrich_sustainability(it)
        it["ai"] = compute_confidence(user, it)
        # climate score based on tag overlap + category heuristic
        overlap = len(set(it.get("tags", [])) & set(tags))
        cat = it.get("category", "")
        hot = (weather.get("temp_c") or 22) >= 25
        cold = (weather.get("temp_c") or 22) < 15
        boost = 0
        if hot and cat in ("Tops", "Dresses", "Bottoms"):
            boost += 5
        if hot and cat == "Outerwear":
            boost -= 15
        if cold and cat == "Outerwear":
            boost += 15
        it["climate_score"] = round(overlap * 8 + boost + it["ai"]["score"] * 0.4, 1)

    items.sort(key=lambda x: -x["climate_score"])
    return {
        "weather": weather,
        "climate_tags": tags,
        "items": items[:12],
    }


# =============== AI ALTERATION ADVISOR ================
@api.get("/products/{product_id}/alterations")
async def alterations(product_id: str, user: dict = Depends(current_user)):
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    pred = predict_size(user, p)
    conf = pred.get("confidence", 100)
    if conf >= 70 or conf < 55:
        # 70+ = perfect, don't recommend alterations; <55 = swap size instead
        return {"advisable": False, "confidence": conf, "suggestions": []}

    profile = user.get("body_profile") or {}
    cat = p.get("category", "").lower()
    sugs = []
    if cat == "bottoms":
        h = profile.get("height_cm") or 165
        if h < 160:
            sugs.append({"area": "Hem", "action": "Shorten hem by 3-5 cm to prevent bunching."})
        if h > 175:
            sugs.append({"area": "Hem", "action": "Ask for extra 2 cm hem allowance if available."})
        sugs.append({"area": "Waist", "action": "Take in the waist by 1-2 cm for a cleaner drape."})
    elif cat == "tops":
        sugs.append({"area": "Sleeves", "action": "Shorten sleeve length by 1-2 cm for balanced proportion."})
        sugs.append({"area": "Sides", "action": "Slight side-seam nip (~1 cm) for a more tailored line."})
    elif cat == "dresses":
        sugs.append({"area": "Straps", "action": "Adjust straps up by ~1 cm to raise the neckline."})
        sugs.append({"area": "Waist", "action": "Add a subtle waist dart for definition."})
    elif cat == "outerwear":
        sugs.append({"area": "Sleeves", "action": "Shorten sleeves to hit the wrist bone (typically 1-2 cm)."})
        sugs.append({"area": "Shoulders", "action": "If shoulders sit past your natural shoulder, ask a tailor to rework the shoulder seam."})
    else:
        sugs.append({"area": "General", "action": "Take a fit photo to a tailor for a personalised adjustment."})

    return {
        "advisable": True,
        "confidence": conf,
        "predicted_size": pred.get("size"),
        "note": "Fit is close but not perfect — small alterations can make this piece feel bespoke.",
        "suggestions": sugs,
    }


# =============== LOYALTY COINS ================
async def _award_coins(user_id: str, amount: int, reason: str):
    if amount <= 0:
        return
    await db.users.update_one({"id": user_id}, {"$inc": {"coins": amount}})
    await db.coin_ledger.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "amount": amount,
        "reason": reason,
        "created_at": now_iso(),
    })


@api.get("/coins")
async def get_coins(user: dict = Depends(current_user)):
    u = await db.users.find_one({"id": user["id"]}, {"_id": 0, "coins": 1})
    balance = u.get("coins", 0)
    log_ = await db.coin_ledger.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).limit(50).to_list(50)
    return {"balance": balance, "log": log_}


class CoinRedeemIn(BaseModel):
    amount: int
    product_id: Optional[str] = None


@api.post("/coins/redeem")
async def redeem_coins(body: CoinRedeemIn, user: dict = Depends(current_user)):
    if body.amount <= 0:
        raise HTTPException(400, "Invalid amount")
    u = await db.users.find_one({"id": user["id"]})
    bal = u.get("coins", 0)
    if bal < body.amount:
        raise HTTPException(400, f"Not enough coins (balance {bal})")
    await db.users.update_one({"id": user["id"]}, {"$inc": {"coins": -body.amount}})
    await db.coin_ledger.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "amount": -body.amount,
        "reason": f"Redeemed for ₹{body.amount} discount" + (f" on {body.product_id}" if body.product_id else ""),
        "created_at": now_iso(),
    })
    return {"ok": True, "balance": bal - body.amount, "discount_inr": body.amount}


# =============== SUSTAINABLE ALTERNATIVES ================
@api.get("/products/{product_id}/greener")
async def greener(product_id: str, user: Optional[dict] = Depends(_get_optional_user)):
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    enrich_sustainability(p)
    # find same-category items with eco_score >= p's eco_score + 15 and >= 65 (B or better)
    alts = await db.products.find(
        {"category": p["category"], "id": {"$ne": product_id}}, {"_id": 0}
    ).to_list(200)
    better = []
    for a in alts:
        enrich_sustainability(a)
        if a["eco_score"] >= 65 and a["eco_score"] >= p["eco_score"] + 10:
            if user:
                a["ai"] = compute_confidence(user, a)
            better.append(a)
    better.sort(key=lambda x: -x["eco_score"])
    return {"original": p, "greener": better[:6]}


# =============== GROUP VOTING ================
class VoteIn(BaseModel):
    product_id: str
    vote: str  # yes | no | maybe


@api.post("/groups/{group_id}/vote")
async def group_vote(group_id: str, body: VoteIn, user: dict = Depends(current_user)):
    if body.vote not in ("yes", "no", "maybe"):
        raise HTTPException(400, "Invalid vote")
    g = await db.groups.find_one({"id": group_id, "member_ids": user["id"]})
    if not g:
        raise HTTPException(404, "Not a member")
    # replace previous vote by this user on this product
    await db.groups.update_one(
        {"id": group_id},
        {"$pull": {"votes": {"user_id": user["id"], "product_id": body.product_id}}}
    )
    await db.groups.update_one(
        {"id": group_id},
        {"$push": {"votes": {
            "product_id": body.product_id, "user_id": user["id"],
            "user_name": user["name"], "vote": body.vote, "at": now_iso(),
        }}}
    )
    return {"ok": True}


# =============== LIVE RUNWAY (multi-pose stills) ================
RUNWAY_POSES = ["front", "walking", "side", "posing", "back", "casual"]


@api.post("/runway/{product_id}")
async def runway(product_id: str, user: dict = Depends(current_user)):
    """Generate 4 pose stills to be shown as a runway loop on the frontend."""
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    u = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    ref = u.get("avatar_b64")
    if not ref:
        raise HTTPException(400, "Build your avatar first")

    color = (p.get("colors") or ["neutral"])[0]
    frames = []
    poses_to_render = RUNWAY_POSES[:4]  # 4 frames for MVP speed
    for pose in poses_to_render:
        prompt = (
            f"Same person from reference wearing a {color} {p['name']} by {p['brand']}. "
            f"Pose: {POSES[pose]}. Keep face, hair, and skin tone consistent. "
            "Studio runway backdrop, soft cinematic lighting, minimal background."
        )
        img = await _generate_image(prompt, ref_b64=ref)
        if img:
            frames.append({"pose": pose, "image": f"data:image/png;base64,{img}"})

    if not frames:
        raise HTTPException(502, "Runway generation failed")

    await db.runway_reels.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "product_id": product_id,
        "frame_count": len(frames),
        "created_at": now_iso(),
    })
    return {"frames": frames, "product_id": product_id}


# =============== MISC ================
@api.get("/")
async def root():
    return {"service": "FitAI", "status": "ok"}


app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown():
    client.close()
