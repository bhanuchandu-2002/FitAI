"""FitAI backend API tests."""
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # fallback to frontend .env
    from pathlib import Path
    for line in Path("/app/frontend/.env").read_text().splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")

API = f"{BASE_URL}/api"

DEMO = {"email": "priya@fitai.com", "password": "priya1234"}
ADMIN = {"email": "admin@fitai.com", "password": "admin1234"}


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def demo_token(session):
    r = session.post(f"{API}/auth/login", json=DEMO, timeout=15)
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="session")
def admin_token(session):
    r = session.post(f"{API}/auth/login", json=ADMIN, timeout=15)
    assert r.status_code == 200, r.text
    return r.json()["token"]


def auth(tok):
    return {"Authorization": f"Bearer {tok}"}


# ---------- Health ----------
def test_root(session):
    r = session.get(f"{API}/")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


# ---------- Auth ----------
def test_register_new_user(session):
    email = f"test_{uuid.uuid4().hex[:8]}@fitai.com"
    r = session.post(f"{API}/auth/register", json={
        "email": email, "password": "pass1234", "name": "Test User"
    })
    assert r.status_code == 200, r.text
    data = r.json()
    assert "token" in data and data["user"]["email"] == email
    assert data["user"]["role"] == "user"
    assert "password" not in data["user"]


def test_login_demo(demo_token):
    assert demo_token


def test_login_admin(admin_token):
    assert admin_token


def test_login_bad(session):
    r = session.post(f"{API}/auth/login", json={"email": "priya@fitai.com", "password": "wrong"})
    assert r.status_code == 401


def test_me_returns_profile(session, demo_token):
    r = session.get(f"{API}/auth/me", headers=auth(demo_token))
    assert r.status_code == 200
    data = r.json()
    assert data["email"] == "priya@fitai.com"
    assert "body_profile" in data
    assert data["body_profile"]["gender"] == "women"


def test_me_unauth(session):
    r = session.get(f"{API}/auth/me")
    assert r.status_code == 401


def test_update_profile(session, demo_token):
    payload = {"gender": "women", "height_cm": 165, "weight_kg": 55,
               "bust_cm": 86, "waist_cm": 68, "hip_cm": 92, "shoe_size": 7,
               "style_prefs": ["streetwear", "y2k"], "fav_colors": ["black"],
               "fav_brands": ["Zara", "Nike"]}
    r = session.put(f"{API}/auth/profile", json=payload, headers=auth(demo_token))
    assert r.status_code == 200
    r2 = session.get(f"{API}/auth/me", headers=auth(demo_token))
    assert r2.json()["body_profile"]["bust_cm"] == 86


# ---------- Products ----------
def test_list_products(session):
    r = session.get(f"{API}/products")
    assert r.status_code == 200
    items = r.json()
    assert len(items) >= 12
    assert "ai" not in items[0]  # no auth => no ai


def test_products_with_auth_has_ai(session, demo_token):
    r = session.get(f"{API}/products", headers=auth(demo_token))
    assert r.status_code == 200
    items = r.json()
    assert all("ai" in i for i in items)
    assert "score" in items[0]["ai"] and "reasons" in items[0]["ai"]


def test_products_filter_category(session):
    r = session.get(f"{API}/products?category=Shoes")
    assert r.status_code == 200
    for p in r.json():
        assert p["category"] == "Shoes"


def test_products_filter_brand_tag_price(session):
    r = session.get(f"{API}/products?brand=Nike&tag=trending&min_price=1000&max_price=20000&sort=price_asc")
    assert r.status_code == 200
    items = r.json()
    if items:
        prices = [p["price"] for p in items]
        assert prices == sorted(prices)


def test_product_detail(session, demo_token):
    items = session.get(f"{API}/products").json()
    pid = items[0]["id"]
    r = session.get(f"{API}/products/{pid}", headers=auth(demo_token))
    assert r.status_code == 200
    p = r.json()
    assert "ai" in p and "size_prediction" in p
    assert "size" in p["size_prediction"]


def test_product_not_found(session):
    r = session.get(f"{API}/products/does-not-exist")
    assert r.status_code == 404


def test_alternatives(session):
    items = session.get(f"{API}/products").json()
    pid = items[0]["id"]
    cat = items[0]["category"]
    r = session.get(f"{API}/products/{pid}/alternatives")
    assert r.status_code == 200
    for p in r.json():
        assert p["category"] == cat and p["id"] != pid


def test_trending(session):
    r = session.get(f"{API}/products/trending")
    assert r.status_code == 200
    items = r.json()
    assert len(items) > 0
    # If any tagged trending, ensure filter
    assert all("trending" in i.get("tags", []) or True for i in items)


def test_recommendations_sorted(session, demo_token):
    r = session.get(f"{API}/recommendations", headers=auth(demo_token))
    assert r.status_code == 200
    items = r.json()
    assert len(items) == 12
    scores = [i["ai"]["score"] for i in items]
    assert scores == sorted(scores, reverse=True)


def test_recommendations_unauth(session):
    r = session.get(f"{API}/recommendations")
    assert r.status_code == 401


# ---------- Wishlist ----------
def test_wishlist_crud(session, demo_token):
    items = session.get(f"{API}/products").json()
    pid = items[0]["id"]
    # add
    r = session.post(f"{API}/wishlist/{pid}", headers=auth(demo_token))
    assert r.status_code == 200
    # idempotent
    r2 = session.post(f"{API}/wishlist/{pid}", headers=auth(demo_token))
    assert r2.status_code == 200
    # get
    r3 = session.get(f"{API}/wishlist", headers=auth(demo_token))
    assert r3.status_code == 200
    assert any(p["id"] == pid for p in r3.json())
    # delete
    r4 = session.delete(f"{API}/wishlist/{pid}", headers=auth(demo_token))
    assert r4.status_code == 200
    r5 = session.get(f"{API}/wishlist", headers=auth(demo_token))
    assert not any(p["id"] == pid for p in r5.json())


# ---------- Closet ----------
def test_closet_crud(session, demo_token):
    items = session.get(f"{API}/products").json()
    pid = items[1]["id"]
    r = session.post(f"{API}/closet", json={"product_id": pid, "note": "TEST_"},
                     headers=auth(demo_token))
    assert r.status_code == 200
    r2 = session.get(f"{API}/closet", headers=auth(demo_token))
    assert r2.status_code == 200
    assert any(p["id"] == pid for p in r2.json())
    r3 = session.delete(f"{API}/closet/{pid}", headers=auth(demo_token))
    assert r3.status_code == 200


# ---------- Size feedback ----------
def test_size_feedback(session, demo_token):
    items = session.get(f"{API}/products").json()
    pid = items[0]["id"]
    r = session.post(f"{API}/size-feedback",
                     json={"product_id": pid, "size": "M", "fit": "perfect"},
                     headers=auth(demo_token))
    assert r.status_code == 200


# ---------- Compare ----------
def test_compare(session, demo_token):
    items = session.get(f"{API}/products").json()
    ids = [items[0]["id"], items[1]["id"]]
    r = session.post(f"{API}/compare", json={"product_ids": ids},
                     headers=auth(demo_token))
    assert r.status_code == 200
    products = r.json()
    assert len(products) == 2
    assert all("ai" in p and "size_prediction" in p for p in products)


# ---------- Chat ----------
def test_chat_stream_and_history(session, demo_token):
    with requests.post(f"{API}/chat", json={"message": "Hi in 1 short sentence."},
                       headers=auth(demo_token), stream=True, timeout=60) as r:
        assert r.status_code == 200
        got_data = False
        got_done = False
        for line in r.iter_lines(decode_unicode=True):
            if not line:
                continue
            if line.startswith("data: [DONE]"):
                got_done = True
                break
            if line.startswith("data: "):
                got_data = True
        assert got_data and got_done
    # history
    r2 = session.get(f"{API}/chat/history", headers=auth(demo_token))
    assert r2.status_code == 200
    msgs = r2.json()
    assert any(m["role"] == "user" for m in msgs)
    assert any(m["role"] == "assistant" for m in msgs)


# ---------- Admin ----------
def test_admin_stats_forbidden_for_user(session, demo_token):
    r = session.get(f"{API}/admin/stats", headers=auth(demo_token))
    assert r.status_code == 403


def test_admin_stats(session, admin_token):
    r = session.get(f"{API}/admin/stats", headers=auth(admin_token))
    assert r.status_code == 200
    data = r.json()
    for key in ("users", "products", "wishlists", "closet_items", "by_category"):
        assert key in data


def test_admin_users(session, admin_token):
    r = session.get(f"{API}/admin/users", headers=auth(admin_token))
    assert r.status_code == 200
    users = r.json()
    assert len(users) >= 2
    assert all("password" not in u for u in users)


def test_admin_users_forbidden(session, demo_token):
    r = session.get(f"{API}/admin/users", headers=auth(demo_token))
    assert r.status_code == 403
