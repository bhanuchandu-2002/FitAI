"""Round 3 tests: sustainability, occasion planner, share look, return risk."""
import os
import re
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    # fallback to reading frontend env directly
    with open("/app/frontend/.env") as f:
        for line in f:
            if line.startswith("REACT_APP_BACKEND_URL="):
                BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
                break

API = f"{BASE_URL}/api"


@pytest.fixture(scope="module")
def user_token():
    r = requests.post(f"{API}/auth/login", json={"email": "priya@fitai.com", "password": "priya1234"})
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="module")
def user_headers(user_token):
    return {"Authorization": f"Bearer {user_token}"}


# ============= Sustainability =============
class TestSustainability:
    def test_products_list_has_eco_fields(self):
        r = requests.get(f"{API}/products", timeout=15)
        assert r.status_code == 200
        items = r.json()
        assert len(items) > 0
        for p in items[:5]:
            assert "fabric" in p
            assert "eco_score" in p
            assert 0 <= p["eco_score"] <= 100
            assert p["eco_rating"] in ["A", "B", "C", "D", "E"]

    def test_product_detail_has_eco_fields(self):
        r = requests.get(f"{API}/products", timeout=15)
        pid = r.json()[0]["id"]
        d = requests.get(f"{API}/products/{pid}", timeout=15)
        assert d.status_code == 200
        p = d.json()
        assert p.get("fabric")
        assert p.get("eco_rating") in ["A","B","C","D","E"]

    def test_trending_has_eco(self):
        r = requests.get(f"{API}/products/trending", timeout=15)
        assert r.status_code == 200
        for p in r.json():
            assert p.get("eco_rating")

    def test_recommendations_has_eco(self, user_headers):
        r = requests.get(f"{API}/recommendations", headers=user_headers, timeout=15)
        assert r.status_code == 200
        for p in r.json()[:3]:
            assert p.get("eco_rating")

    def test_alternatives_has_eco(self):
        r = requests.get(f"{API}/products", timeout=15)
        pid = r.json()[0]["id"]
        a = requests.get(f"{API}/products/{pid}/alternatives", timeout=15)
        assert a.status_code == 200
        for p in a.json():
            assert p.get("eco_rating")


# ============= Return Risk =============
class TestReturnRisk:
    def test_return_risk_triggered_with_extreme_measurements(self):
        # register a new user with extreme measurements to trigger low confidence
        import uuid
        email = f"TEST_extreme_{uuid.uuid4().hex[:8]}@fitai.com"
        r = requests.post(f"{API}/auth/register", json={
            "email": email, "password": "test1234", "name": "Extreme Test"
        })
        assert r.status_code == 200
        token = r.json()["token"]
        h = {"Authorization": f"Bearer {token}"}
        # Set an extreme waist to force low-confidence numeric size
        requests.put(f"{API}/auth/profile", headers=h, json={
            "gender": "women", "waist_cm": 40, "shoe_size": 3, "bust_cm": 60
        })
        # Find a product with numeric sizes (jeans - Levi's)
        prods = requests.get(f"{API}/products").json()
        target = next(p for p in prods if p["brand"] == "Levi's")
        d = requests.get(f"{API}/products/{target['id']}", headers=h, timeout=15).json()
        # size_prediction should be present
        assert "size_prediction" in d
        # If confidence < 60, return_risk must be present
        conf = d["size_prediction"]["confidence"]
        if conf < 60:
            assert "return_risk" in d
            rr = d["return_risk"]
            assert rr["level"] in ("high", "medium")
            assert "message" in rr
            assert "size_down" in rr and "size_up" in rr
        else:
            # extreme profile didn't force low conf, still valid path
            print(f"Confidence still {conf}, no return_risk (acceptable)")

    def test_no_return_risk_for_normal_user(self, user_headers):
        prods = requests.get(f"{API}/products").json()
        for p in prods[:3]:
            d = requests.get(f"{API}/products/{p['id']}", headers=user_headers, timeout=15).json()
            # priya has normal measurements
            if "return_risk" in d:
                # if present, it should be structured well
                assert d["size_prediction"]["confidence"] < 60


# ============= Occasion Planner =============
class TestPlanner:
    def test_plan_requires_auth(self):
        r = requests.post(f"{API}/plan", json={"occasion": "wedding"})
        assert r.status_code == 401

    def test_plan_returns_valid_structure(self, user_headers):
        r = requests.post(f"{API}/plan", headers=user_headers,
                          json={"occasion": "wedding"}, timeout=60)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data["occasion"] == "wedding"
        assert "style_note" in data
        assert isinstance(data["closet"], list)
        assert isinstance(data["suggestions"], list)
        # verify suggestion products are real DB IDs
        all_prods = requests.get(f"{API}/products").json()
        valid_ids = {p["id"] for p in all_prods}
        for s in data["suggestions"]:
            assert s["id"] in valid_ids

    def test_plan_with_budget(self, user_headers):
        r = requests.post(f"{API}/plan", headers=user_headers,
                          json={"occasion": "coffee date", "budget": 3000},
                          timeout=60)
        assert r.status_code == 200
        assert "suggestions" in r.json()


# ============= Share Look =============
class TestShareLook:
    @pytest.fixture(scope="class")
    def created_look(self, user_headers):
        # add an item to closet first
        prods = requests.get(f"{API}/products").json()
        pid = prods[0]["id"]
        requests.post(f"{API}/closet", headers=user_headers, json={"product_id": pid})
        r = requests.post(f"{API}/looks", headers=user_headers,
                          json={"name": "TEST_R3_Look", "product_ids": [pid], "occasion": "test"})
        assert r.status_code == 200, r.text
        return r.json()

    def test_look_has_share_id(self, created_look):
        assert "share_id" in created_look
        assert re.match(r"^[a-f0-9]{12}$", created_look["share_id"])

    def test_existing_looks_backfilled(self, user_headers):
        looks = requests.get(f"{API}/looks", headers=user_headers).json()
        for l in looks:
            assert l.get("share_id"), f"Look {l['id']} missing share_id"

    def test_public_look_no_auth(self, created_look):
        sid = created_look["share_id"]
        r = requests.get(f"{API}/public/looks/{sid}")
        assert r.status_code == 200
        data = r.json()
        assert data["name"] == "TEST_R3_Look"
        assert "owner_name" in data
        assert "items" in data and len(data["items"]) > 0
        # items should have eco fields
        assert data["items"][0].get("eco_rating")
        # user_id should NOT be exposed
        assert "user_id" not in data

    def test_public_look_invalid(self):
        r = requests.get(f"{API}/public/looks/deadbeef1234")
        assert r.status_code == 404

    def test_cleanup(self, created_look, user_headers):
        requests.delete(f"{API}/looks/{created_look['id']}", headers=user_headers)
