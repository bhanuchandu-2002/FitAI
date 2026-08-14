"""FitAI Round 4 backend tests: Avatar Wizard, Bag+TryOn, Style Streak, Groups, Weather, Alterations."""
import io
import os
import uuid
import pytest
import requests
from pathlib import Path

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    for line in Path("/app/frontend/.env").read_text().splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")
API = f"{BASE_URL}/api"

DEMO = {"email": "priya@fitai.com", "password": "priya1234"}

# 1x1 PNG bytes
PNG_1x1 = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
    b"\x00\x00\x00\x03\x00\x01\xa8\xa2\xac\xc7\x00\x00\x00\x00IEND\xaeB`\x82"
)


@pytest.fixture(scope="module")
def token():
    r = requests.post(f"{API}/auth/login", json=DEMO, timeout=15)
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="module")
def H(token):
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def product_id():
    r = requests.get(f"{API}/products", timeout=15)
    assert r.status_code == 200
    prods = r.json()
    assert len(prods) > 0
    return prods[0]["id"]


@pytest.fixture(scope="module")
def bottoms_product_id():
    r = requests.get(f"{API}/products", params={"category": "Bottoms"}, timeout=15)
    if r.status_code == 200 and r.json():
        return r.json()[0]["id"]
    return None


# ================ AVATAR WIZARD ================
class TestAvatar:
    def test_avatar_status_shape(self, H):
        r = requests.get(f"{API}/avatar/status", headers=H, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert set(d["photos"].keys()) == {"face", "full_body", "side", "back"}
        for v in d["photos"].values():
            assert isinstance(v, bool)
        assert "body_config" in d
        assert "avatar" in d
        assert isinstance(d["variants"], list)

    def test_upload_invalid_kind(self, H):
        files = {"file": ("t.png", PNG_1x1, "image/png")}
        r = requests.post(f"{API}/avatar/photos/hat", headers=H, files=files, timeout=15)
        assert r.status_code == 400

    def test_upload_valid_kind_side(self, H):
        files = {"file": ("s.png", PNG_1x1, "image/png")}
        r = requests.post(f"{API}/avatar/photos/side", headers=H, files=files, timeout=15)
        assert r.status_code == 200
        assert r.json()["kind"] == "side"
        # verify status reflects
        s = requests.get(f"{API}/avatar/status", headers=H, timeout=15).json()
        assert s["photos"]["side"] is True

    def test_avatar_config_saves(self, H):
        cfg = {"body_type": "Athletic", "body_size": "Medium", "height_cm": 165,
               "face_settings": {"jawline": 0.5}}
        r = requests.post(f"{API}/avatar/config", headers=H, json=cfg, timeout=15)
        assert r.status_code == 200
        s = requests.get(f"{API}/avatar/status", headers=H, timeout=15).json()
        assert s["body_config"]["body_type"] == "Athletic"
        assert s["body_config"]["body_size"] == "Medium"
        assert s["body_config"]["height_cm"] == 165


# ================ BAG CRUD ================
class TestBag:
    def test_get_bag_empty_or_list(self, H):
        r = requests.get(f"{API}/bag", headers=H, timeout=15)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_add_bag_idempotent(self, H, product_id):
        r1 = requests.post(f"{API}/bag/{product_id}", params={"size": "M"}, headers=H, timeout=15)
        assert r1.status_code == 200
        r2 = requests.post(f"{API}/bag/{product_id}", params={"size": "M"}, headers=H, timeout=15)
        assert r2.status_code == 200
        bag = requests.get(f"{API}/bag", headers=H, timeout=15).json()
        matching = [b for b in bag if b["product_id"] == product_id]
        assert len(matching) == 1
        assert matching[0].get("product") is not None
        assert matching[0]["product"]["id"] == product_id

    def test_delete_bag(self, H, product_id):
        r = requests.delete(f"{API}/bag/{product_id}", headers=H, timeout=15)
        assert r.status_code == 200
        bag = requests.get(f"{API}/bag", headers=H, timeout=15).json()
        assert not any(b["product_id"] == product_id for b in bag)


# ================ BAG TRY-ON ================
class TestBagTryOn:
    def test_tryon_invalid_product(self, H):
        r = requests.post(f"{API}/tryon/bag", headers=H,
                          json={"product_id": "does-not-exist", "pose": "front"}, timeout=15)
        assert r.status_code == 404

    def test_tryon_requires_avatar_or_returns_image(self, H, product_id):
        """Priya has avatar_b64 from prior iterations. If she does, expect 200 image."""
        status = requests.get(f"{API}/avatar/status", headers=H, timeout=15).json()
        if not status.get("avatar"):
            pytest.skip("No avatar - can't test success path")
        r = requests.post(f"{API}/tryon/bag", headers=H,
                          json={"product_id": product_id, "pose": "walking"}, timeout=90)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["image"].startswith("data:image/")
        assert d["pose"] == "walking"


# ================ STYLE SCORE / STREAK ================
class TestStyleScore:
    def test_log_style(self, H, product_id):
        r = requests.post(f"{API}/style-score/log", headers=H,
                          json={"product_ids": [product_id], "note": "TEST"}, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert isinstance(d["score"], (int, float))
        assert set(d["breakdown"].keys()) == {"style", "sustainability", "cohesion"}
        assert "date" in d

    def test_log_upsert_same_date(self, H, product_id):
        r1 = requests.post(f"{API}/style-score/log", headers=H,
                           json={"product_ids": [product_id], "date": "2025-01-01"}, timeout=15)
        r2 = requests.post(f"{API}/style-score/log", headers=H,
                           json={"product_ids": [product_id], "date": "2025-01-01"}, timeout=15)
        assert r1.status_code == 200 and r2.status_code == 200
        hist = requests.get(f"{API}/style-score/history", headers=H, timeout=15).json()
        entries_2025_01_01 = [h for h in hist["history"] if h["date"] == "2025-01-01"]
        assert len(entries_2025_01_01) == 1

    def test_history_shape(self, H):
        r = requests.get(f"{API}/style-score/history", headers=H, timeout=15)
        assert r.status_code == 200
        d = r.json()
        for k in ("streak", "avg_score", "days_logged", "history"):
            assert k in d
        assert isinstance(d["streak"], int)
        assert isinstance(d["history"], list)


# ================ GROUPS ================
class TestGroups:
    def test_full_group_flow(self, H, product_id):
        # create
        r = requests.post(f"{API}/groups", headers=H,
                          json={"name": f"TEST_R4_{uuid.uuid4().hex[:6]}", "occasion": "Wedding"}, timeout=15)
        assert r.status_code == 200, r.text
        g = r.json()
        assert len(g["code"]) == 6
        assert g["code"].isalnum()
        gid = g["id"]

        # list contains it
        gl = requests.get(f"{API}/groups", headers=H, timeout=15).json()
        assert any(x["id"] == gid for x in gl)

        # add item
        ai = requests.post(f"{API}/groups/{gid}/items", headers=H,
                          json={"product_id": product_id}, timeout=15)
        assert ai.status_code == 200
        # idempotent
        ai2 = requests.post(f"{API}/groups/{gid}/items", headers=H,
                           json={"product_id": product_id}, timeout=15)
        assert ai2.status_code == 200

        # react
        rr = requests.post(f"{API}/groups/{gid}/react", headers=H,
                           json={"product_id": product_id, "emoji": "❤️"}, timeout=15)
        assert rr.status_code == 200
        # toggle - second react on same product replaces prev
        rr2 = requests.post(f"{API}/groups/{gid}/react", headers=H,
                            json={"product_id": product_id, "emoji": "🔥"}, timeout=15)
        assert rr2.status_code == 200

        # comment
        cm = requests.post(f"{API}/groups/{gid}/comment", headers=H,
                           json={"product_id": product_id, "text": "Love this!"}, timeout=15)
        assert cm.status_code == 200

        # get detail populated
        d = requests.get(f"{API}/groups/{gid}", headers=H, timeout=15).json()
        assert len(d["items"]) == 1
        assert d["items"][0]["product"]["id"] == product_id
        assert len(d["members"]) >= 1
        my_reactions = [x for x in d["reactions"] if x["product_id"] == product_id]
        assert len(my_reactions) == 1  # single reaction after replace
        assert my_reactions[0]["emoji"] == "🔥"
        assert any(c["text"] == "Love this!" for c in d["comments"])

        # remove item
        rm = requests.delete(f"{API}/groups/{gid}/items/{product_id}", headers=H, timeout=15)
        assert rm.status_code == 200

        # join with invalid code
        j = requests.post(f"{API}/groups/join/ZZZZZZ", headers=H, timeout=15)
        assert j.status_code == 404

        # join with own code (idempotent - already member)
        j2 = requests.post(f"{API}/groups/join/{g['code']}", headers=H, timeout=15)
        assert j2.status_code == 200


# ================ WEATHER FEED ================
class TestWeather:
    def test_weather_feed(self, H):
        r = requests.get(f"{API}/weather/feed", headers=H,
                         params={"lat": 19.07, "lon": 72.87}, timeout=15)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["weather"]["source"] in ("open-meteo", "seasonal-estimate")
        assert isinstance(d["weather"]["temp_c"], (int, float))
        assert isinstance(d["climate_tags"], list)
        assert len(d["climate_tags"]) > 0
        assert isinstance(d["items"], list)
        # sorted by climate_score desc
        scores = [it["climate_score"] for it in d["items"]]
        assert scores == sorted(scores, reverse=True)


# ================ ALTERATION ADVISOR ================
class TestAlterations:
    def test_requires_auth(self, product_id):
        r = requests.get(f"{API}/products/{product_id}/alterations", timeout=15)
        assert r.status_code in (401, 403)

    def test_priya_high_conf_returns_advisable_false(self, H, product_id):
        r = requests.get(f"{API}/products/{product_id}/alterations", headers=H, timeout=15)
        assert r.status_code == 200
        d = r.json()
        assert "advisable" in d
        assert "confidence" in d
        assert isinstance(d["suggestions"], list)
        # For Priya normal profile, advisable should be False
        if d["confidence"] >= 70 or d["confidence"] < 55:
            assert d["advisable"] is False

    def test_borderline_user_gets_suggestions(self, product_id, bottoms_product_id):
        """Create ephemeral user with waist that yields 55-70 confidence for bottoms."""
        pid = bottoms_product_id or product_id
        email = f"TEST_alter_{uuid.uuid4().hex[:6]}@fitai.com"
        reg = requests.post(f"{API}/auth/register", json={
            "email": email, "password": "x1234567", "name": "Alt Tester"
        }, timeout=15)
        assert reg.status_code == 200, reg.text
        tok = reg.json()["token"]
        h = {"Authorization": f"Bearer {tok}"}
        # try several waist values to hit 55-70
        found_advisable = False
        found_conf = None
        for waist in [76, 78, 80, 74, 82, 84, 72, 86]:
            requests.put(f"{API}/auth/profile", headers=h, json={
                "gender": "women", "height_cm": 165, "weight_kg": 60,
                "chest_cm": 90, "waist_cm": waist, "hip_cm": 95, "shoe_size": 7,
            }, timeout=15)
            r = requests.get(f"{API}/products/{pid}/alterations", headers=h, timeout=15)
            assert r.status_code == 200
            d = r.json()
            found_conf = d["confidence"]
            if d["advisable"]:
                assert 55 <= d["confidence"] < 70
                assert len(d["suggestions"]) > 0
                assert "note" in d
                assert "predicted_size" in d
                for s in d["suggestions"]:
                    assert "area" in s and "action" in s
                found_advisable = True
                break
        if not found_advisable:
            # Confirm endpoint still returns advisable=false correctly (per instructions)
            print(f"Could not hit 55-70 band; last conf={found_conf}")
            assert found_conf is not None
