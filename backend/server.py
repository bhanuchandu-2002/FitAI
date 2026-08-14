"""FitAI - AI Commerce Decision Intelligence Platform - Backend."""
import os
import uuid
import logging
from pathlib import Path
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Any

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Header, status
from fastapi.responses import StreamingResponse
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


async def seed_products():
    count = await db.products.count_documents({})
    if count > 0:
        return
    for p in SEED_PRODUCTS:
        doc = {"id": str(uuid.uuid4()), "created_at": now_iso(), **p}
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
    return items


@api.get("/products/{product_id}")
async def get_product(product_id: str, user: Optional[dict] = Depends(_get_optional_user)):
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    if user:
        p["ai"] = compute_confidence(user, p)
        p["size_prediction"] = predict_size(user, p)
    return p


@api.get("/products/{product_id}/alternatives")
async def alternatives(product_id: str, user: Optional[dict] = Depends(_get_optional_user)):
    p = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Product not found")
    alts = await db.products.find(
        {"category": p["category"], "id": {"$ne": product_id}}, {"_id": 0}
    ).limit(6).to_list(6)
    if user:
        for a in alts:
            a["ai"] = compute_confidence(user, a)
    return alts


# =============== RECOMMENDATIONS ================
@api.get("/recommendations")
async def recommendations(user: dict = Depends(current_user)):
    items = await db.products.find({}, {"_id": 0}).to_list(200)
    for item in items:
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
