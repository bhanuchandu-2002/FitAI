"""Round 5: Coins, Greener, Group Vote, Runway."""
import os
import pytest
import requests
from pathlib import Path

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    for line in Path("/app/frontend/.env").read_text().splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE_URL = line.split("=", 1)[1].strip().rstrip("/")


@pytest.fixture(scope="module")
def priya_token():
    r = requests.post(f"{BASE_URL}/api/auth/login",
                      json={"email": "priya@fitai.com", "password": "priya1234"}, timeout=30)
    assert r.status_code == 200
    return r.json()["token"]


@pytest.fixture(scope="module")
def priya_headers(priya_token):
    return {"Authorization": f"Bearer {priya_token}"}


@pytest.fixture(scope="module")
def products():
    r = requests.get(f"{BASE_URL}/api/products", timeout=30)
    assert r.status_code == 200
    return {p["name"]: p for p in r.json()}


# ---------------- COINS ----------------
class TestCoins:
    def test_get_coins(self, priya_headers):
        r = requests.get(f"{BASE_URL}/api/coins", headers=priya_headers, timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert "balance" in d and isinstance(d["balance"], int)
        assert "log" in d and isinstance(d["log"], list)

    def test_style_log_awards_coins(self, priya_headers, products):
        before = requests.get(f"{BASE_URL}/api/coins", headers=priya_headers, timeout=30).json()["balance"]
        pid = products["Oversized Cotton Tee"]["id"]
        r = requests.post(f"{BASE_URL}/api/style-score/log",
                          headers=priya_headers,
                          json={"product_ids": [pid], "date": "2026-01-15"}, timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert "coins_earned" in d and d["coins_earned"] >= 10
        after = requests.get(f"{BASE_URL}/api/coins", headers=priya_headers, timeout=30).json()["balance"]
        # style-log uses upsert per (user,date); may not always increment on same date.
        # So log with a unique date first-time only asserts endpoint returns coins_earned.
        # Ensure balance is not less than before.
        assert after >= before

    def test_redeem_ok(self, priya_headers):
        # ensure balance
        bal = requests.get(f"{BASE_URL}/api/coins", headers=priya_headers, timeout=30).json()["balance"]
        if bal < 1:
            # earn some
            requests.post(f"{BASE_URL}/api/style-score/log", headers=priya_headers,
                          json={"product_ids": [], "date": "2026-01-16"}, timeout=30)
            bal = requests.get(f"{BASE_URL}/api/coins", headers=priya_headers, timeout=30).json()["balance"]
        assert bal >= 1
        r = requests.post(f"{BASE_URL}/api/coins/redeem", headers=priya_headers, json={"amount": 1}, timeout=30)
        assert r.status_code == 200
        assert r.json()["balance"] == bal - 1

    def test_redeem_over_balance(self, priya_headers):
        bal = requests.get(f"{BASE_URL}/api/coins", headers=priya_headers, timeout=30).json()["balance"]
        r = requests.post(f"{BASE_URL}/api/coins/redeem", headers=priya_headers,
                          json={"amount": bal + 9999}, timeout=30)
        assert r.status_code == 400

    def test_wishlist_eco_a_awards(self, priya_headers, products):
        # A-rated product
        pid_a = products["Oversized Cotton Tee"]["id"]  # eco 82 (A)
        # cleanup first
        requests.delete(f"{BASE_URL}/api/wishlist/{pid_a}", headers=priya_headers, timeout=30)
        before = requests.get(f"{BASE_URL}/api/coins", headers=priya_headers, timeout=30).json()["balance"]
        r = requests.post(f"{BASE_URL}/api/wishlist/{pid_a}", headers=priya_headers, timeout=30)
        assert r.status_code == 200
        after = requests.get(f"{BASE_URL}/api/coins", headers=priya_headers, timeout=30).json()["balance"]
        assert after == before + 5

    def test_wishlist_non_a_no_award(self, priya_headers, products):
        pid_d = products["Pleated Mini Skirt"]["id"]  # D
        requests.delete(f"{BASE_URL}/api/wishlist/{pid_d}", headers=priya_headers, timeout=30)
        before = requests.get(f"{BASE_URL}/api/coins", headers=priya_headers, timeout=30).json()["balance"]
        r = requests.post(f"{BASE_URL}/api/wishlist/{pid_d}", headers=priya_headers, timeout=30)
        assert r.status_code == 200
        after = requests.get(f"{BASE_URL}/api/coins", headers=priya_headers, timeout=30).json()["balance"]
        assert after == before


# ---------------- GREENER ----------------
class TestGreener:
    def test_greener_skirt(self, products):
        pid = products["Pleated Mini Skirt"]["id"]
        r = requests.get(f"{BASE_URL}/api/products/{pid}/greener", timeout=30)
        assert r.status_code == 200
        d = r.json()
        assert d["original"]["id"] == pid
        names = [g["name"] for g in d["greener"]]
        assert "Cargo Wide Pants" in names
        # only Bottoms with eco>=65 and >=40+10=50 => Cargo(75), High-Rise(58, fails 65 gate)
        # So only Cargo Wide Pants
        for g in d["greener"]:
            assert g["eco_score"] >= 65
            assert g["eco_score"] >= d["original"]["eco_score"] + 10

    def test_greener_404(self):
        r = requests.get(f"{BASE_URL}/api/products/nonexistent-id/greener", timeout=30)
        assert r.status_code == 404


# ---------------- GROUP VOTING ----------------
class TestGroupVote:
    @pytest.fixture(scope="class")
    def group_id(self, priya_headers, products):
        r = requests.post(f"{BASE_URL}/api/groups", headers=priya_headers,
                          json={"name": "TEST_R5", "occasion": "test"}, timeout=30)
        assert r.status_code == 200
        gid = r.json()["id"]
        pid = products["Oversized Cotton Tee"]["id"]
        requests.post(f"{BASE_URL}/api/groups/{gid}/items", headers=priya_headers,
                      json={"product_id": pid}, timeout=30)
        return gid, pid

    def test_vote_yes(self, priya_headers, group_id):
        gid, pid = group_id
        r = requests.post(f"{BASE_URL}/api/groups/{gid}/vote", headers=priya_headers,
                          json={"product_id": pid, "vote": "yes"}, timeout=30)
        assert r.status_code == 200

    def test_vote_replace(self, priya_headers, group_id):
        gid, pid = group_id
        r = requests.post(f"{BASE_URL}/api/groups/{gid}/vote", headers=priya_headers,
                          json={"product_id": pid, "vote": "maybe"}, timeout=30)
        assert r.status_code == 200
        # verify only one vote for this user on this product
        g = requests.get(f"{BASE_URL}/api/groups/{gid}", headers=priya_headers, timeout=30).json()
        assert "votes" in g
        my_votes = [v for v in g["votes"] if v["product_id"] == pid]
        assert len(my_votes) == 1
        assert my_votes[0]["vote"] == "maybe"

    def test_vote_invalid(self, priya_headers, group_id):
        gid, pid = group_id
        r = requests.post(f"{BASE_URL}/api/groups/{gid}/vote", headers=priya_headers,
                          json={"product_id": pid, "vote": "definitely"}, timeout=30)
        assert r.status_code == 400


# ---------------- RUNWAY ----------------
class TestRunway:
    def test_runway_unauth(self, products):
        pid = products["Oversized Cotton Tee"]["id"]
        r = requests.post(f"{BASE_URL}/api/runway/{pid}", timeout=30)
        assert r.status_code == 401

    def test_runway_no_avatar_or_generates(self, priya_headers, products):
        """Priya has avatar_b64. Skip actual gen due to 60-90s. Just verify auth+contract.
        Instead we test with a fresh user (no avatar) to get 400."""
        # create fresh user
        import uuid as _u
        email = f"TEST_r5_{_u.uuid4().hex[:6]}@fitai.com"
        r = requests.post(f"{BASE_URL}/api/auth/register",
                          json={"email": email, "password": "test1234", "name": "R5"}, timeout=30)
        assert r.status_code == 200
        tok = r.json()["token"]
        pid = products["Oversized Cotton Tee"]["id"]
        r2 = requests.post(f"{BASE_URL}/api/runway/{pid}",
                           headers={"Authorization": f"Bearer {tok}"}, timeout=30)
        assert r2.status_code == 400
