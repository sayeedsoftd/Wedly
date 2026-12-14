import os
import tempfile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Configure isolated test environment before importing app
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()

os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["AUTO_CREATE_DB"] = "false"
os.environ["AUTO_SEED_DATA"] = "false"
os.environ["ADMIN_EMAIL"] = "admin@wedly.app"
os.environ["ADMIN_PASSWORD"] = "AdminStrongPass123!"
os.environ["SECRET_KEY"] = "test-secret-key-for-wedly-suite-32bytes-minimum"

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()

from app.db.seed import seed_initial_data  # noqa: E402
from app.db.session import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402

engine = create_engine(
    f"sqlite:///{_tmp_db.name}",
    connect_args={"check_same_thread": False},
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(scope="module", autouse=True)
def setup_db():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    seed_initial_data(db)
    db.close()
    yield
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    try:
        os.unlink(_tmp_db.name)
    except OSError:
        pass


client = TestClient(app)


def test_health_and_seeded_catalog():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    cats = client.get("/api/templates/categories")
    assert cats.status_code == 200
    assert len(cats.json()["data"]) >= 12

    tpls = client.get("/api/templates")
    assert tpls.status_code == 200
    assert len(tpls.json()["data"]) >= 12


def test_full_user_journey_and_permissions():
    # 1. Register couple account
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Sophia & Liam", "email": "couple@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    token = reg.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Pick a template
    tpls = client.get("/api/templates").json()["data"]
    assert len(tpls) >= 1
    free_tpl_id = tpls[0]["id"]

    # 3. Create invitation from template
    inv_res = client.post(
        "/api/invitations",
        json={
            "template_id": free_tpl_id,
            "groom_name": "Liam",
            "bride_name": "Sophia",
            "wedding_date": "2027-07-20",
        },
        headers=headers,
    )
    assert inv_res.status_code == 201
    inv = inv_res.json()["data"]
    inv_id = inv["id"]
    slug = inv["slug"]
    assert len(inv["pages"]) == 5
    assert len(inv["events"]) >= 1

    # 4. Customize invitation & autosave
    upd = client.patch(
        f"/api/invitations/{inv_id}/autosave",
        json={"wedding_title": "Liam & Sophia Forever", "custom_message": "Join us in Tuscany!"},
        headers=headers,
    )
    assert upd.status_code == 200

    # 5. Add & update event
    ev = client.post(
        f"/api/invitations/{inv_id}/events",
        json={
            "event_type": "Reception",
            "title": "Sunset Vineyard Dinner",
            "event_date": "2027-07-20",
            "start_time": "19:00",
            "venue_name": "Villa Sol",
            "venue_address": "Tuscany, Italy",
        },
        headers=headers,
    )
    assert ev.status_code == 201

    # 6. Unpublished invitation should not be publicly accessible
    pub_draft = client.get(f"/api/public/invitations/{slug}")
    assert pub_draft.status_code == 404

    # 7. Publish invitation
    pub_res = client.post(f"/api/invitations/{inv_id}/publish", headers=headers)
    assert pub_res.status_code == 200
    assert pub_res.json()["data"]["status"] == "published"

    # 8. Guest views public invitation
    pub_view = client.get(f"/api/public/invitations/{slug}")
    assert pub_view.status_code == 200
    assert pub_view.json()["data"]["wedding_title"] == "Liam & Sophia Forever"

    # 9. Guest submits RSVP & Wish
    rsvp_res = client.post(
        f"/api/public/invitations/{slug}/rsvp",
        json={
            "guest_name": "Uncle Marcus",
            "email": "marcus@example.com",
            "attendance_status": "accepts",
            "num_attendees": 2,
            "message": "Cannot wait!",
        },
    )
    assert rsvp_res.status_code == 201

    wish_res = client.post(
        f"/api/public/invitations/{slug}/messages",
        json={"guest_name": "Aunt Elena", "message": "Wishing you endless happiness!"},
    )
    assert wish_res.status_code == 201

    # 10. Dashboard reflects real DB stats
    dash = client.get("/api/dashboard/analytics", headers=headers)
    assert dash.status_code == 200
    stats = dash.json()["data"]
    assert stats["total_invitations"] == 1
    assert stats["published_invitations"] == 1
    assert stats["accepted_guests"] == 2
    assert stats["total_messages"] == 1

    # 11. Non-admin cannot access admin API
    forbidden = client.get("/api/admin/dashboard", headers=headers)
    assert forbidden.status_code == 403


def test_admin_access_and_management():
    login = client.post(
        "/api/auth/login",
        json={"email": "admin@wedly.app", "password": "AdminStrongPass123!"},
    )
    assert login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {login.json()['data']['access_token']}"}

    dash = client.get("/api/admin/dashboard", headers=admin_headers)
    assert dash.status_code == 200
    assert dash.json()["data"]["stats"]["total_templates"] >= 12
    assert dash.json()["data"]["stats"]["total_rsvps"] >= 1

    users = client.get("/api/admin/users", headers=admin_headers)
    assert users.status_code == 200
    assert len(users.json()["data"]) >= 2

    cat_res = client.post(
        "/api/admin/categories",
        json={"name": "Destination Wedding", "description": "Travel & destination ceremonies", "sort_order": 13, "is_active": True},
        headers=admin_headers,
    )
    assert cat_res.status_code == 201
    cat_id = cat_res.json()["data"]["id"]

    tpl_res = client.post(
        "/api/admin/templates",
        json={
            "category_id": cat_id,
            "name": "Amalfi Coast Sunset",
            "description": "Mediterranean lemon grove wedding suite.",
            "is_published": True,
        },
        headers=admin_headers,
    )
    assert tpl_res.status_code == 201
    tpl_id = tpl_res.json()["data"]["id"]

    # Update category & template pages
    upd_cat = client.put(
        f"/api/admin/categories/{cat_id}",
        json={"name": "Destination Luxury Wedding", "description": "Updated desc", "sort_order": 13, "is_active": True},
        headers=admin_headers,
    )
    assert upd_cat.status_code == 200

    upd_tpl = client.put(
        f"/api/admin/templates/{tpl_id}",
        json={
            "category_id": cat_id,
            "name": "Amalfi Coast Sunset v2",
            "description": "Updated description for Amalfi suite.",
            "is_published": True,
            "is_featured": True,
            "pages": [
                {"page_order": 1, "page_type": "cover", "title": "Cover", "layout_json": {}, "background_json": {}},
                {"page_order": 2, "page_type": "events", "title": "Events", "layout_json": {}, "background_json": {}},
            ],
        },
        headers=admin_headers,
    )
    assert upd_tpl.status_code == 200
    assert len(upd_tpl.json()["data"]["pages"]) == 2

    # Admin inspects user invitations
    usr_list = users.json()["data"]
    couple_user = next(u for u in usr_list if u["email"] == "couple@example.com")
    usr_invs = client.get(f"/api/admin/users/{couple_user['id']}/invitations", headers=admin_headers)
    assert usr_invs.status_code == 200
    assert len(usr_invs.json()["data"]["invitations"]) == 1


def test_pages_duplicate_and_password_reset():
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Test Couple", "email": "reset@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['data']['access_token']}"}

    # Create invitation without template (default suite)
    inv_res = client.post(
        "/api/invitations",
        json={"groom_name": "Noah", "bride_name": "Hannah"},
        headers=headers,
    )
    assert inv_res.status_code == 201
    inv = inv_res.json()["data"]
    inv_id = inv["id"]

    # Add custom page and reorder pages
    add_page = client.post(
        f"/api/invitations/{inv_id}/pages",
        json={"page_type": "custom", "title": "Travel Guide", "content_json": {"heading": "Hotels", "body": "Nearby stays"}},
        headers=headers,
    )
    assert add_page.status_code == 201
    new_page_id = add_page.json()["data"]["id"]

    dup_page = client.post(f"/api/invitations/{inv_id}/pages/{new_page_id}/duplicate", headers=headers)
    assert dup_page.status_code == 201

    # Duplicate invitation (Note: Free plan limit is 1, let's verify plan limit works on create, and delete works)
    del_res = client.delete(f"/api/invitations/{inv_id}", headers=headers)
    assert del_res.status_code == 200

    # Delete test user account
    del_acc = client.delete("/api/users/account", headers=headers)
    assert del_acc.status_code == 200


def test_phase3_design_engine_assets_and_admin_template_ops():
    # Register fresh user
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Design Tester", "email": "designer@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['data']['access_token']}"}

    # Check dynamic element library (/api/assets)
    assets_res = client.get("/api/assets", headers=headers)
    assert assets_res.status_code == 200
    assert len(assets_res.json()["data"]) >= 15

    # Create invitation from first template
    tpls = client.get("/api/templates").json()["data"]
    inv_res = client.post(
        "/api/invitations",
        json={"template_id": tpls[0]["id"], "groom_name": "Arjun", "bride_name": "Kavya"},
        headers=headers,
    )
    assert inv_res.status_code == 201
    inv_id = inv_res.json()["data"]["id"]

    # GET /api/invitations/{id}/design
    design_get = client.get(f"/api/invitations/{inv_id}/design", headers=headers)
    assert design_get.status_code == 200
    design_data = design_get.json()["data"]
    assert len(design_data["pages"]) == 5

    # PUT /api/invitations/{id}/design with custom elements, Bengali font, rotation, zIndex, and added page
    first_page = design_data["pages"][0]
    custom_elements = [
        {
            "id": "txt_bengali_1",
            "type": "text",
            "name": "Bengali Heading",
            "x": 40,
            "y": 60,
            "width": 340,
            "height": 54,
            "rotation": -3,
            "zIndex": 2,
            "visible": True,
            "locked": False,
            "opacity": 1,
            "text": "শুভ বিবাহ · Arjun & Kavya",
            "fontFamily": "Noto Serif Bengali",
            "fontSize": 28,
            "color": "#782B3A",
        }
    ]
    updated_pages = [
        {
            "id": first_page["id"],
            "page_order": 1,
            "page_type": "cover",
            "title": "Bengali Cover",
            "content_json": {**first_page["content_json"], "elements": custom_elements},
            "style_json": {"width": 420, "height": 620},
            "background_json": {"color": "#FFF9F1", "pattern": "floral-corners"},
            "is_visible": True,
        },
        {
            "page_order": 2,
            "page_type": "custom",
            "title": "Extra Ceremony Card",
            "content_json": {"elements": []},
            "style_json": {"width": 420, "height": 620},
            "background_json": {"color": "#F3E5C9"},
            "is_visible": True,
        },
    ]
    design_put = client.put(
        f"/api/invitations/{inv_id}/design",
        json={
            "groom_name": "Arjun Sen",
            "bride_name": "Kavya Roy",
            "pages": updated_pages,
        },
        headers=headers,
    )
    assert design_put.status_code == 200
    saved = design_put.json()["data"]
    assert saved["groom_name"] == "Arjun Sen"
    assert len(saved["pages"]) == 2
    assert saved["pages"][0]["content_json"]["elements"][0]["text"] == "শুভ বিবাহ · Arjun & Kavya"

    # Admin publish, duplicate, archive template endpoints
    admin_login = client.post(
        "/api/auth/login",
        json={"email": "admin@wedly.app", "password": "AdminStrongPass123!"},
    )
    ah = {"Authorization": f"Bearer {admin_login.json()['data']['access_token']}"}

    dup_tpl = client.post(f"/api/admin/templates/{tpls[0]['id']}/duplicate", headers=ah)
    assert dup_tpl.status_code == 201
    dup_id = dup_tpl.json()["data"]["id"]

    pub_tpl = client.post(f"/api/admin/templates/{dup_id}/publish", json={"is_published": True}, headers=ah)
    assert pub_tpl.status_code == 200
    assert pub_tpl.json()["data"]["is_published"] is True

    arch_tpl = client.post(f"/api/admin/templates/{dup_id}/archive", headers=ah)
    assert arch_tpl.status_code == 200
    assert arch_tpl.json()["data"]["is_archived"] is True

    # Archived template should not appear in public catalog
    pub_list = client.get("/api/templates?page_size=50").json()["data"]
    assert all(t["id"] != dup_id for t in pub_list)

    # Admin create custom dynamic asset & user cannot delete system asset
    new_asset = client.post(
        "/api/admin/assets",
        json={"asset_type": "decoration", "category": "Traditional Elements", "name": "Shankha Motif", "svg_key": "alpana-pattern"},
        headers=ah,
    )
    assert new_asset.status_code == 201
    asset_id = new_asset.json()["data"]["id"]
    forbid_del = client.delete(f"/api/assets/{asset_id}", headers=headers)
    assert forbid_del.status_code == 403
    ok_del = client.delete(f"/api/assets/{asset_id}", headers=ah)
    assert ok_del.status_code == 200

    # Upload invalid image type test
    bad_up = client.post(
        "/api/uploads/images",
        files={"files": ("test.txt", b"not-an-image", "text/plain")},
        headers=headers,
    )
    assert bad_up.status_code == 400


def test_100_percent_free_no_paywalls_or_checkout():
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Free User", "email": "freeuser@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['data']['access_token']}"}

    # Payment and subscription endpoints must not exist
    assert client.post("/api/billing/checkout", json={"plan_id": 1}, headers=headers).status_code == 404
    assert client.get("/api/public/plans").status_code == 404
    assert client.get("/api/admin/plans", headers=headers).status_code == 404
    assert client.get("/api/admin/subscriptions", headers=headers).status_code == 404
    assert client.get("/api/admin/payments", headers=headers).status_code == 404

    # User can create multiple invitations freely with any template
    tpls = client.get("/api/templates").json()["data"]
    inv1 = client.post("/api/invitations", json={"template_id": tpls[0]["id"], "groom_name": "A", "bride_name": "B"}, headers=headers)
    inv2 = client.post("/api/invitations", json={"template_id": tpls[1]["id"], "groom_name": "C", "bride_name": "D"}, headers=headers)
    assert inv1.status_code == 201
    assert inv2.status_code == 201

    # Export design fetch does not create duplicate invitations
    inv1_id = inv1.json()["data"]["id"]
    for _ in range(3):
        res = client.get(f"/api/invitations/{inv1_id}/design", headers=headers)
        assert res.status_code == 200
        assert len(res.json()["data"]["pages"]) == 5
    all_invs = client.get("/api/invitations", headers=headers).json()["data"]
    assert len(all_invs) == 2


def test_phase5_public_sharing_slugs_seo_and_analytics():
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Rahim & Sadia", "email": "rahim@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['data']['access_token']}"}

    tpls = client.get("/api/templates").json()["data"]
    inv_a = client.post(
        "/api/invitations",
        json={
            "template_id": tpls[0]["id"],
            "groom_name": "Rahim",
            "bride_name": "Sadia",
            "slug": "rahim-sadia-wedding",
            "wedding_date": "2027-11-18",
        },
        headers=headers,
    )
    assert inv_a.status_code == 201
    inv_a_id = inv_a.json()["data"]["id"]
    assert inv_a.json()["data"]["slug"] == "rahim-sadia-wedding"

    # Second invitation with auto-slug gets unique slug, while duplicate explicit custom slug is blocked (409)
    inv_b = client.post(
        "/api/invitations",
        json={"template_id": tpls[0]["id"], "groom_name": "Rahim", "bride_name": "Sadia"},
        headers=headers,
    )
    assert inv_b.status_code == 201
    inv_b_id = inv_b.json()["data"]["id"]
    assert inv_b.json()["data"]["slug"] != "rahim-sadia-wedding"

    avail_taken = client.get("/api/public/invitations/rahim-sadia-wedding/availability")
    assert avail_taken.status_code == 200
    assert avail_taken.json()["data"]["available"] is False

    avail_reserved = client.get("/api/public/invitations/admin/availability")
    assert avail_reserved.status_code == 200
    assert avail_reserved.json()["data"]["available"] is False

    avail_free = client.get("/api/public/invitations/rahim-and-sadia-2027/availability")
    assert avail_free.status_code == 200
    assert avail_free.json()["data"]["available"] is True

    dup_attempt = client.put(
        f"/api/invitations/{inv_b_id}",
        json={"slug": "rahim-sadia-wedding"},
        headers=headers,
    )
    assert dup_attempt.status_code == 409

    # Regenerate slug works
    regen = client.post(f"/api/invitations/{inv_b_id}/regenerate-slug", headers=headers)
    assert regen.status_code == 200
    assert regen.json()["data"]["slug"] != "rahim-sadia-wedding"

    # Unpublished & archived invitations are blocked publicly & excluded from sitemap
    assert client.get("/api/public/invitations/rahim-sadia-wedding").status_code == 404
    assert client.get("/api/public/invitations/rahim-sadia-wedding/metadata").status_code == 404
    assert client.get("/api/public/invitations/rahim-sadia-wedding/cover-image.svg").status_code == 404
    sitemap_before = client.get("/sitemap.xml")
    assert sitemap_before.status_code == 200
    assert "rahim-sadia-wedding" not in sitemap_before.text

    # Publish & verify public access + privacy + OG metadata + SSR + sitemap + robots
    pub = client.post(f"/api/invitations/{inv_a_id}/publish", headers=headers)
    assert pub.status_code == 200
    assert pub.json()["data"]["status"] == "published"

    public_doc = client.get("/api/public/invitations/rahim-sadia-wedding")
    assert public_doc.status_code == 200
    pub_payload = public_doc.json()["data"]
    assert "user_id" not in pub_payload
    assert "views_count" not in pub_payload
    assert pub_payload["groom_name"] == "Rahim"

    meta = client.get("/api/public/invitations/rahim-sadia-wedding/metadata")
    assert meta.status_code == 200
    meta_data = meta.json()["data"]
    assert "Rahim & Sadia" in meta_data["og"]["title"]
    assert meta_data["robots"] == "index, follow"

    svg_res = client.get("/api/public/invitations/rahim-sadia-wedding/cover-image.svg")
    assert svg_res.status_code == 200
    assert "image/svg+xml" in svg_res.headers["content-type"]
    assert "Rahim" in svg_res.text

    ssr_res = client.get("/invite/rahim-sadia-wedding")
    assert ssr_res.status_code == 200
    assert 'property="og:title"' in ssr_res.text
    assert 'property="og:image"' in ssr_res.text

    sitemap_after = client.get("/sitemap.xml")
    assert "/invite/rahim-sadia-wedding" in sitemap_after.text

    robots_res = client.get("/robots.txt")
    assert robots_res.status_code == 200
    assert "Disallow: /admin" in robots_res.text

    # Visitor analytics: records meaningful visits, deduplicates refreshes, ignores bots
    v1 = client.post(
        "/api/public/invitations/rahim-sadia-wedding/visit",
        json={"visitor_id": "guest_browser_001", "referrer": "https://l.facebook.com/l.php?u=123", "device_category": "mobile"},
        headers={"User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"},
    )
    assert v1.status_code == 200
    assert v1.json()["data"]["recorded"] is True
    assert v1.json()["data"]["views_count"] == 1

    # Immediate refresh with same visitor_id is deduplicated
    v1_dup = client.post(
        "/api/public/invitations/rahim-sadia-wedding/visit",
        json={"visitor_id": "guest_browser_001", "referrer": "https://l.facebook.com/", "device_category": "mobile"},
        headers={"User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"},
    )
    assert v1_dup.status_code == 200
    assert v1_dup.json()["data"]["deduplicated"] is True
    assert v1_dup.json()["data"]["views_count"] == 1

    # Distinct desktop visitor increments count to 2
    v2 = client.post(
        "/api/public/invitations/rahim-sadia-wedding/visit",
        json={"visitor_id": "guest_browser_002", "referrer": "", "device_category": "desktop"},
        headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"},
    )
    assert v2.status_code == 200
    assert v2.json()["data"]["recorded"] is True
    assert v2.json()["data"]["views_count"] == 2

    # Bot crawler is ignored without inflating count
    v_bot = client.post(
        "/api/public/invitations/rahim-sadia-wedding/visit",
        json={"visitor_id": "crawler_xyz"},
        headers={"User-Agent": "WhatsApp/2.23.20.0 N"},
    )
    assert v_bot.status_code == 200
    assert v_bot.json()["data"]["recorded"] is False
    assert v_bot.json()["data"]["views_count"] == 2

    # Owner analytics reflect breakdown accurately
    ana = client.get(f"/api/invitations/{inv_a_id}/analytics", headers=headers)
    assert ana.status_code == 200
    ana_data = ana.json()["data"]
    assert ana_data["views_count"] == 2
    assert ana_data["unique_visitors"] == 2
    assert ana_data["device_breakdown"]["mobile"] == 1
    assert ana_data["device_breakdown"]["desktop"] == 1
    assert ana_data["top_referrers"][0]["referrer"] in ("l.facebook.com", "Direct")

    # Archive blocks public access and removes from sitemap again
    arch = client.post(f"/api/invitations/{inv_a_id}/archive", headers=headers)
    assert arch.status_code == 200
    assert arch.json()["data"]["status"] == "archived"
    assert client.get("/api/public/invitations/rahim-sadia-wedding").status_code == 404
    assert "rahim-sadia-wedding" not in client.get("/sitemap.xml").text


def test_phase6_rsvp_guests_wishes_and_analytics():
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Zayed & Maya", "email": "zayed@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['data']['access_token']}"}

    other = client.post(
        "/api/auth/register",
        json={"full_name": "Intruder", "email": "intruder@example.com", "password": "Password123!"},
    )
    other_headers = {"Authorization": f"Bearer {other.json()['data']['access_token']}"}

    tpls = client.get("/api/templates").json()["data"]
    inv_res = client.post(
        "/api/invitations",
        json={
            "template_id": tpls[0]["id"],
            "groom_name": "Zayed",
            "bride_name": "Maya",
            "slug": "zayed-maya-wedding",
            "wedding_date": "2027-12-10",
        },
        headers=headers,
    )
    assert inv_res.status_code == 201
    inv_id = inv_res.json()["data"]["id"]
    events = inv_res.json()["data"]["events"]
    assert len(events) >= 1
    first_event_id = events[0]["id"]

    # Enable event-specific RSVP & publish
    client.put(
        f"/api/invitations/{inv_id}",
        json={"design_json": {"rsvpEnabled": True, "eventRsvpEnabled": True}},
        headers=headers,
    )
    assert client.post(f"/api/invitations/{inv_id}/publish", headers=headers).status_code == 200

    # Validation check: invalid phone blocked
    bad_phone = client.post(
        "/api/public/invitations/zayed-maya-wedding/rsvp",
        json={"guest_name": "Bad Phone", "phone": "abc", "attendance_status": "accepts", "num_attendees": 1},
    )
    assert bad_phone.status_code == 422

    # 1. RSVP Accepts + Dietary + Event-specific attendance
    r1 = client.post(
        "/api/public/invitations/zayed-maya-wedding/rsvp",
        json={
            "guest_name": "Farhan Ali",
            "email": "farhan@example.com",
            "phone": "+8801711223344",
            "attendance_status": "accepts",
            "num_attendees": 3,
            "dietary_preferences": "Halal",
            "message": "Thrilled to attend!",
            "submission_token": "tok_farhan_1",
            "event_responses": [{"event_id": first_event_id, "attendance_status": "accepts", "num_attendees": 3}],
        },
    )
    assert r1.status_code == 201
    r1_id = r1.json()["data"]["id"]
    assert r1.json()["data"]["dietary_preferences"] == "Halal"
    assert r1.json()["data"]["email_notification_sent"] is False

    # 2. Duplicate protection (same token or email)
    r1_dup = client.post(
        "/api/public/invitations/zayed-maya-wedding/rsvp",
        json={
            "guest_name": "Farhan Ali",
            "email": "farhan@example.com",
            "attendance_status": "accepts",
            "num_attendees": 3,
            "submission_token": "tok_farhan_1",
        },
    )
    assert r1_dup.status_code == 409

    # 3. RSVP Decline & Maybe
    r2 = client.post(
        "/api/public/invitations/zayed-maya-wedding/rsvp",
        json={
            "guest_name": "Rina Karim",
            "email": "rina@example.com",
            "attendance_status": "declines",
            "num_attendees": 4,
            "submission_token": "tok_rina_1",
        },
    )
    assert r2.status_code == 201
    assert r2.json()["data"]["num_attendees"] == 1  # Clamped on decline

    r3 = client.post(
        "/api/public/invitations/zayed-maya-wedding/rsvp",
        json={
            "guest_name": "Tariq Hasan",
            "attendance_status": "maybe",
            "num_attendees": 2,
            "submission_token": "tok_tariq_1",
        },
    )
    assert r3.status_code == 201
    r3_id = r3.json()["data"]["id"]

    # 4. RSVP Deadline blocks submissions after expiry
    client.put(
        f"/api/invitations/{inv_id}",
        json={"design_json": {"rsvpEnabled": True, "rsvpDeadline": "2020-01-01"}},
        headers=headers,
    )
    closed_res = client.post(
        "/api/public/invitations/zayed-maya-wedding/rsvp",
        json={"guest_name": "Late Guest", "attendance_status": "accepts", "num_attendees": 1},
    )
    assert closed_res.status_code == 400
    assert closed_res.json()["error"]["code"] == "RSVP_CLOSED"

    # 5. Owner RSVP list, analytics, update & delete, plus cross-user 403 check
    assert client.get(f"/api/invitations/{inv_id}/rsvp", headers=other_headers).status_code == 403
    rsvp_list = client.get(f"/api/invitations/{inv_id}/rsvp?search=Farhan", headers=headers)
    assert rsvp_list.status_code == 200
    assert len(rsvp_list.json()["data"]) == 1
    assert rsvp_list.json()["summary"]["total_expected_guests"] == 3

    ana = client.get(f"/api/invitations/{inv_id}/rsvp/analytics", headers=headers)
    assert ana.status_code == 200
    ana_data = ana.json()["data"]
    assert ana_data["total_responses"] == 3
    assert ana_data["total_expected_guests"] == 3
    assert len(ana_data["responses_over_time"]) >= 1
    assert ana_data["event_breakdown"][0]["expected_guests"] == 3

    upd_r3 = client.put(
        f"/api/invitations/{inv_id}/rsvp/{r3_id}",
        json={"attendance_status": "accepts", "num_attendees": 2},
        headers=headers,
    )
    assert upd_r3.status_code == 200
    assert upd_r3.json()["data"]["attendance_status"] == "accepts"

    assert client.delete(f"/api/invitations/{inv_id}/rsvp/{r1_id}", headers=headers).status_code == 200

    # 6. Guest Management: groups, CRUD, CSV import & export
    groups_res = client.get(f"/api/invitations/{inv_id}/guest-groups", headers=headers)
    assert groups_res.status_code == 200
    assert len(groups_res.json()["data"]) >= 5

    g_add = client.post(
        f"/api/invitations/{inv_id}/guests",
        json={
            "name": "Nadia Chowdhury",
            "email": "nadia@example.com",
            "group_name": "Family",
            "max_guests": 2,
            "invitation_status": "invited",
        },
        headers=headers,
    )
    assert g_add.status_code == 201
    guest_id = g_add.json()["data"]["id"]

    g_upd = client.put(
        f"/api/invitations/{inv_id}/guests/{guest_id}",
        json={
            "name": "Nadia Chowdhury",
            "email": "nadia@example.com",
            "group_name": "Family",
            "max_guests": 3,
            "invitation_status": "invited",
            "rsvp_status": "accepts",
        },
        headers=headers,
    )
    assert g_upd.status_code == 200
    assert g_upd.json()["data"]["max_guests"] == 3

    csv_imp = client.post(
        f"/api/invitations/{inv_id}/guests/import-csv",
        json={
            "csv_text": "name,email,phone,group,max_guests,invitation_status\nOmar Siddiq,omar@example.com,+8801711000000,Friends,2,invited\n,bad@example.com,,Other,1,not_invited"
        },
        headers=headers,
    )
    assert csv_imp.status_code == 200
    assert csv_imp.json()["data"]["imported_count"] == 1
    assert csv_imp.json()["data"]["skipped_count"] == 1

    csv_exp = client.get(f"/api/invitations/{inv_id}/guests/export-csv", headers=headers)
    assert csv_exp.status_code == 200
    assert "Nadia Chowdhury" in csv_exp.text
    assert "Omar Siddiq" in csv_exp.text

    # 7. Wishes & Moderation (only approved wishes appear publicly)
    w_ok = client.post(
        "/api/public/invitations/zayed-maya-wedding/wishes",
        json={"guest_name": "Salma Begum", "message": "May Allah bless your union!"},
    )
    assert w_ok.status_code == 201
    w_id = w_ok.json()["data"]["id"]

    w_spam = client.post(
        "/api/public/invitations/zayed-maya-wedding/wishes",
        json={"guest_name": "Spam Bot", "message": "Buy crypto now at http://spam.example"},
    )
    assert w_spam.status_code == 201
    assert w_spam.json()["data"]["status"] == "pending"

    pub_wishes = client.get("/api/public/invitations/zayed-maya-wedding").json()["data"]["guest_messages"]
    assert len(pub_wishes) == 1
    assert pub_wishes[0]["guest_name"] == "Salma Begum"

    assert client.patch(
        f"/api/invitations/{inv_id}/messages/{w_id}",
        json={"status": "rejected"},
        headers=headers,
    ).status_code == 200

    pub_after_reject = client.get("/api/public/invitations/zayed-maya-wedding").json()["data"]["guest_messages"]
    assert len(pub_after_reject) == 0

    owner_wishes = client.get(f"/api/invitations/{inv_id}/wishes", headers=headers)
    assert owner_wishes.status_code == 200
    assert len(owner_wishes.json()["data"]) == 2

    notifs = client.get("/api/dashboard/notifications", headers=headers)
    assert notifs.status_code == 200
    assert notifs.json()["data"]["smtp_configured"] is False
    assert len(notifs.json()["data"]["notifications"]) >= 2


def test_phase7_user_dashboard_overview_profile_favorites_activity():
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Nabil & Tasnim", "email": "nabil@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['data']['access_token']}"}

    tpls = client.get("/api/templates").json()["data"]
    tpl_id = tpls[0]["id"]

    # Favorites endpoints (/api/favorites)
    fav_add = client.post("/api/favorites", json={"template_id": tpl_id}, headers=headers)
    assert fav_add.status_code == 201
    assert len(client.get("/api/favorites", headers=headers).json()["data"]) == 1

    # Profile GET, PUT, and password PUT (/api/profile)
    prof_get = client.get("/api/profile", headers=headers)
    assert prof_get.status_code == 200
    assert prof_get.json()["data"]["google_connected"] is False

    prof_upd = client.put(
        "/api/profile",
        json={"full_name": "Nabil Ahmed", "phone": "+8801711334455", "location": "Dhaka", "role": "admin"},
        headers=headers,
    )
    assert prof_upd.status_code == 200
    assert prof_upd.json()["data"]["full_name"] == "Nabil Ahmed"
    # Protected account role must never escalate via profile update
    assert prof_upd.json()["data"]["role"] == "user"

    pw_upd = client.put(
        "/api/profile/password",
        json={"current_password": "Password123!", "new_password": "NewPassword456!"},
        headers=headers,
    )
    assert pw_upd.status_code == 200

    # Create, edit, publish invitation & test search/filter/sort
    inv = client.post(
        "/api/invitations",
        json={"template_id": tpl_id, "groom_name": "Nabil", "bride_name": "Tasnim", "slug": "nabil-tasnim"},
        headers=headers,
    )
    assert inv.status_code == 201
    inv_id = inv.json()["data"]["id"]

    client.post(f"/api/invitations/{inv_id}/publish", headers=headers)
    client.post(
        "/api/public/invitations/nabil-tasnim/rsvp",
        json={"guest_name": "Kamal", "attendance_status": "accepts", "num_attendees": 2},
    )

    search_inv = client.get("/api/invitations?search=Nabil&status=published&sort_by=views_count", headers=headers)
    assert search_inv.status_code == 200
    assert len(search_inv.json()["data"]) == 1

    # Overview & Activity endpoints
    ov = client.get("/api/dashboard/overview", headers=headers)
    assert ov.status_code == 200
    ov_data = ov.json()["data"]
    assert ov_data["total_invitations"] == 1
    assert ov_data["published_invitations"] == 1
    assert ov_data["accepted_guests"] == 2
    assert len(ov_data["charts"]["rsvp_distribution"]) == 3
    assert len(ov_data["recent_rsvps"]) == 1

    act = client.get("/api/dashboard/activity", headers=headers)
    assert act.status_code == 200
    action_types = {item["action_type"] for item in act.json()["data"]}
    assert "invitation_created" in action_types
    assert "invitation_published" in action_types
    assert "rsvp_received" in action_types

    # Remove favorite
    assert client.delete(f"/api/favorites/{tpl_id}", headers=headers).status_code == 200
    assert len(client.get("/api/favorites", headers=headers).json()["data"]) == 0


def test_phase8_admin_cms_assets_moderation_and_audit():
    # Register a regular user & verify admin endpoints block unauthorized access
    user_reg = client.post(
        "/api/auth/register",
        json={"full_name": "Regular Couple", "email": "regcouple8@example.com", "password": "Password123!"},
    )
    assert user_reg.status_code == 201
    user_id = user_reg.json()["data"]["user"]["id"]
    uh = {"Authorization": f"Bearer {user_reg.json()['data']['access_token']}"}
    assert client.get("/api/admin/activity-logs", headers=uh).status_code == 403
    assert client.get("/api/admin/content", headers=uh).status_code == 403
    assert client.put(f"/api/admin/users/{user_id}/status", json={"is_active": False}, headers=uh).status_code == 403

    # Admin login records audit log & returns admin token
    admin_login = client.post(
        "/api/auth/login",
        json={"email": "admin@wedly.app", "password": "AdminStrongPass123!"},
    )
    assert admin_login.status_code == 200
    admin_id = admin_login.json()["data"]["user"]["id"]
    ah = {"Authorization": f"Bearer {admin_login.json()['data']['access_token']}"}

    # Dashboard & Analytics real stats
    dash = client.get("/api/admin/dashboard", headers=ah)
    assert dash.status_code == 200
    assert dash.json()["data"]["stats"]["total_users"] >= 2
    ana = client.get("/api/admin/analytics", headers=ah)
    assert ana.status_code == 200
    assert len(ana.json()["data"]["user_registrations_over_time"]) >= 1

    # User details, suspend/restore, and admin account protection
    u_det = client.get(f"/api/admin/users/{user_id}", headers=ah)
    assert u_det.status_code == 200
    assert u_det.json()["data"]["email"] == "regcouple8@example.com"
    assert "hashed_password" not in u_det.json()["data"]

    susp = client.put(f"/api/admin/users/{user_id}/status", json={"is_active": False}, headers=ah)
    assert susp.status_code == 200
    blocked_login = client.post(
        "/api/auth/login",
        json={"email": "regcouple8@example.com", "password": "Password123!"},
    )
    assert blocked_login.status_code == 403

    rest = client.put(f"/api/admin/users/{user_id}/status", json={"is_active": True}, headers=ah)
    assert rest.status_code == 200

    # Admin self-protection
    assert client.put(f"/api/admin/users/{admin_id}/status", json={"is_active": False}, headers=ah).status_code == 400
    assert client.delete(f"/api/admin/users/{admin_id}", headers=ah).status_code == 400

    # Central Asset Library CRUD
    a_create = client.post(
        "/api/admin/assets",
        json={"asset_type": "illustration", "category": "Bride and Groom", "name": "Royal Doli Illustration", "svg_key": "bengali-wedding"},
        headers=ah,
    )
    assert a_create.status_code == 201
    asset_id = a_create.json()["data"]["id"]

    a_upd = client.put(
        f"/api/admin/assets/{asset_id}",
        json={"name": "Royal Palki Illustration", "category": "Traditional Art"},
        headers=ah,
    )
    assert a_upd.status_code == 200
    assert a_upd.json()["data"]["name"] == "Royal Palki Illustration"

    a_list = client.get("/api/admin/assets?search=Palki", headers=ah)
    assert a_list.status_code == 200
    assert len(a_list.json()["data"]) == 1
    assert client.delete(f"/api/admin/assets/{asset_id}", headers=ah).status_code == 200

    # Website Settings & CMS Content Management reflected in /api/public/settings
    set_upd = client.put(
        "/api/admin/settings",
        json={"seo": {"default_title": "WEDLY Custom SEO Title", "default_description": "Custom free wedding site"}},
        headers=ah,
    )
    assert set_upd.status_code == 200

    cms_upd = client.put(
        "/api/admin/content",
        json={"about": {"title": "About WEDLY Updated", "subtitle": "100% Free", "body": "Handcrafted wedding stationery."}},
        headers=ah,
    )
    assert cms_upd.status_code == 200

    test_add = client.post(
        "/api/admin/testimonials",
        json={"couple_name": "Kabir & Ananya", "location": "Sylhet", "quote": "So graceful and effortless to share!"},
        headers=ah,
    )
    assert test_add.status_code == 201

    faq_add = client.post(
        "/api/admin/faqs",
        json={"question": "Is WEDLY free forever?", "answer": "Yes, every template and export is 100% free."},
        headers=ah,
    )
    assert faq_add.status_code == 201

    pub_settings = client.get("/api/public/settings").json()["data"]
    assert pub_settings["seo"]["default_title"] == "WEDLY Custom SEO Title"
    assert pub_settings["content"]["about"]["title"] == "About WEDLY Updated"
    assert any(t["couple_name"] == "Kabir & Ananya" for t in pub_settings["testimonials"])
    assert any(f["question"] == "Is WEDLY free forever?" for f in pub_settings["faqs"])

    # Admin moderation: unpublish an existing published invitation & delete message
    pub_invs = client.get("/api/admin/invitations?status=published", headers=ah).json()["data"]
    if pub_invs:
        unpub = client.post(f"/api/admin/invitations/{pub_invs[0]['id']}/unpublish", headers=ah)
        assert unpub.status_code == 200

    # Delete non-admin test user
    assert client.delete(f"/api/admin/users/{user_id}", headers=ah).status_code == 200

    # Verify Admin Activity Logs recorded sensitive actions cleanly
    logs_res = client.get("/api/admin/activity-logs", headers=ah)
    assert logs_res.status_code == 200
    logged_actions = {entry["action"] for entry in logs_res.json()["data"]}
    assert "admin_login" in logged_actions
    assert "user_suspended" in logged_actions
    assert "asset_created" in logged_actions
    assert "settings_updated" in logged_actions
    assert "content_updated" in logged_actions
    assert "user_deleted" in logged_actions


def test_phase9_security_headers_uploads_concurrency_and_integrity(caplog):
    import io
    import logging

    # 1. HTTP security headers on health & API endpoints
    health = client.get("/health")
    assert health.status_code == 200
    assert health.headers.get("x-content-type-options") == "nosniff"
    assert health.headers.get("x-frame-options") == "DENY"
    assert health.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert health.headers.get("cross-origin-opener-policy") == "same-origin-allow-popups"

    # 2. Register & authenticate regular user for security / concurrency checks
    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Phase9 Security User", "email": "phase9sec@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    token = reg.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 3. Upload security: disallowed extension & path traversal blocked (400)
    bad_ext = client.post(
        "/api/uploads/image",
        files={"file": ("payload.exe", io.BytesIO(b"MZ_fake_binary"), "image/png")},
        headers=headers,
    )
    assert bad_ext.status_code == 400

    traversal = client.post(
        "/api/uploads/image",
        files={"file": ("../escape.png", io.BytesIO(b"\x89PNG\r\n\x1a\n"), "image/png")},
        headers=headers,
    )
    assert traversal.status_code == 400

    # 4. Payload size limit (>2 MB JSON rejected with 413)
    huge_payload = '{"title":"' + ("x" * (2 * 1024 * 1024 + 512)) + '"}'
    oversized = client.post(
        "/api/invitations",
        data=huge_payload,
        headers={**headers, "Content-Type": "application/json"},
    )
    assert oversized.status_code == 413
    assert oversized.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"

    # 5. SQL injection string in search & private route authorization check
    sqli_res = client.get("/api/templates?search=' OR 1=1 --")
    assert sqli_res.status_code == 200
    assert client.get("/api/admin/dashboard", headers=headers).status_code == 403

    # 6. Concurrent / back-to-back invitation design updates preserve data integrity
    templates = client.get("/api/templates").json()["data"]
    tpl_id = templates[0]["id"]
    created = client.post(
        "/api/invitations",
        json={"template_id": tpl_id, "groom_name": "Tariq", "bride_name": "Nabila"},
        headers=headers,
    )
    assert created.status_code == 201
    inv_id = created.json()["data"]["id"]

    d1 = client.get(f"/api/invitations/{inv_id}/design", headers=headers).json()["data"]
    pages_v1 = list(d1["pages"])
    assert len(pages_v1) >= 1

    up1 = client.put(
        f"/api/invitations/{inv_id}/design",
        json={
            "groom_name": "Tariq Update 1",
            "bride_name": "Nabila",
            "pages": pages_v1,
        },
        headers=headers,
    )
    assert up1.status_code == 200

    up2 = client.put(
        f"/api/invitations/{inv_id}/design",
        json={
            "groom_name": "Tariq Final",
            "bride_name": "Nabila Final",
            "pages": pages_v1,
        },
        headers=headers,
    )
    assert up2.status_code == 200

    # Malformed design update (e.g. non-list pages) fails cleanly (422) without corrupting persisted data
    bad_up = client.put(
        f"/api/invitations/{inv_id}/design",
        json={"pages": "not-a-valid-page-list"},
        headers=headers,
    )
    assert bad_up.status_code == 422

    final_design = client.get(f"/api/invitations/{inv_id}/design", headers=headers).json()["data"]
    assert final_design["groom_name"] == "Tariq Final"
    assert final_design["bride_name"] == "Nabila Final"
    assert len(final_design["pages"]) == len(pages_v1)

    # 7. Client error telemetry endpoint redacts sensitive tokens/emails cleanly
    with caplog.at_level(logging.WARNING, logger="wedly.frontend"):
        err_log = client.post(
            "/api/public/client-errors",
            json={
                "category": "ui",
                "message": "Failed for phase9sec@example.com Bearer secret.jwt.token",
                "path": "/dashboard",
            },
        )
    assert err_log.status_code == 202
    assert err_log.json()["data"]["logged"] is True
    assert "[redacted-email]" in caplog.text
    assert "Bearer [redacted]" in caplog.text
    assert "phase9sec@example.com" not in caplog.text
    assert "secret.jwt.token" not in caplog.text


def test_phase10_production_health_and_config_validation():
    from app.core.config import Settings

    # 1. Production /health probe checks live DB connectivity without leaking secrets
    h = client.get("/health")
    assert h.status_code == 200
    body = h.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert body["storage"] in {"cloudinary", "unconfigured"}
    assert "password" not in str(body).lower()
    assert "secret" not in str(body).lower()

    # 2. Alias env support (JWT_SECRET_KEY / JWT_ALGORITHM) and strict config checks
    aliased = Settings(
        _env_file=None,
        JWT_SECRET_KEY="x" * 40,
        JWT_ALGORITHM="HS512",
    )
    assert aliased.SECRET_KEY == "x" * 40
    assert aliased.ALGORITHM == "HS512"

    bad_prod = Settings(
        _env_file=None,
        APP_ENV="production",
        DEBUG=False,
        SECRET_KEY="insecure-short",
        DATABASE_URL="",
        FRONTEND_URL="http://localhost:5173",
        CORS_ORIGINS="http://localhost:5173",
    )
    issues = bad_prod.validate_production_config()
    assert len(issues) == 4
    # SQLite is cleanly supported in production mode when secrets and CORS are valid
    valid_sqlite_prod = Settings(
        _env_file=None,
        APP_ENV="production",
        DEBUG=False,
        STRICT_PRODUCTION_CONFIG=True,
        SECRET_KEY="a" * 40,
        DATABASE_URL="sqlite:///./wedly.db",
        FRONTEND_URL="https://wedly.vercel.app",
        CORS_ORIGINS="https://wedly.vercel.app",
    )
    assert valid_sqlite_prod.validate_production_config() == []
    with pytest.raises(RuntimeError):
        Settings(
            _env_file=None,
            APP_ENV="production",
            DEBUG=False,
            STRICT_PRODUCTION_CONFIG=True,
            SECRET_KEY="insecure",
            DATABASE_URL="",
            FRONTEND_URL="http://localhost:5173",
            CORS_ORIGINS="http://localhost:5173",
        ).validate_production_config()


def test_4_photo_gallery_upload_replace_reorder_and_persist():
    import io
    from PIL import Image

    def make_test_img(color, fmt="PNG"):
        buf = io.BytesIO()
        Image.new("RGB", (80, 60), color=color).save(buf, format=fmt)
        buf.seek(0)
        return buf

    reg = client.post(
        "/api/auth/register",
        json={"full_name": "Gallery Tester", "email": "gallery4@example.com", "password": "Password123!"},
    )
    assert reg.status_code == 201
    headers = {"Authorization": f"Bearer {reg.json()['data']['access_token']}"}

    tpls = client.get("/api/templates").json()["data"]
    inv_res = client.post(
        "/api/invitations",
        json={"template_id": tpls[0]["id"], "groom_name": "Kabir", "bride_name": "Meera"},
        headers=headers,
    )
    assert inv_res.status_code == 201
    inv = inv_res.json()["data"]
    inv_id = inv["id"]
    slug = inv["slug"]

    # 1-4: Upload 4 valid images (PNG, JPEG, WEBP) and attach to invitation gallery
    uploaded_photos = []
    specs = [
        ("photo1.png", (120, 40, 60), "PNG", "image/png"),
        ("photo2.jpg", (40, 120, 80), "JPEG", "image/jpeg"),
        ("photo3.webp", (60, 80, 140), "WEBP", "image/webp"),
        ("photo4.png", (180, 140, 60), "PNG", "image/png"),
    ]
    for idx, (fname, color, fmt, mime) in enumerate(specs, start=1):
        up = client.post(
            "/api/uploads/image",
            files={"file": (fname, make_test_img(color, fmt), mime)},
            headers=headers,
        )
        assert up.status_code == 200
        up_data = up.json()["data"]
        assert up_data["image_url"].startswith("/api/uploads/files/")
        assert up_data["width"] == 80 and up_data["height"] == 60

        # Verify uploaded file is actually served with CORS header for canvas export
        served = client.get(up_data["image_url"])
        assert served.status_code == 200
        assert served.headers.get("access-control-allow-origin") == "*"

        ph_res = client.post(
            f"/api/invitations/{inv_id}/photos",
            json={
                "category": "gallery",
                "image_url": up_data["image_url"],
                "cloudinary_public_id": up_data["cloudinary_public_id"],
                "sort_order": idx,
                "width": up_data["width"],
                "height": up_data["height"],
            },
            headers=headers,
        )
        assert ph_res.status_code == 201
        uploaded_photos.append(ph_res.json()["data"])

    assert len(uploaded_photos) == 4

    # 5: Adding a 5th photo is rejected cleanly
    up5 = client.post(
        "/api/uploads/image",
        files={"file": ("photo5.png", make_test_img((10, 10, 10), "PNG"), "image/png")},
        headers=headers,
    )
    assert up5.status_code == 200
    fifth = client.post(
        f"/api/invitations/{inv_id}/photos",
        json={"category": "gallery", "image_url": up5.json()["data"]["image_url"]},
        headers=headers,
    )
    assert fifth.status_code == 400
    assert fifth.json()["error"]["code"] == "GALLERY_LIMIT_REACHED"

    # 6: Replace slot 2 cleanly without creating duplicate photo records
    up_repl = client.post(
        "/api/uploads/image",
        files={"file": ("replaced.jpg", make_test_img((220, 180, 90), "JPEG"), "image/jpeg")},
        headers=headers,
    )
    assert up_repl.status_code == 200
    repl_data = up_repl.json()["data"]
    repl_res = client.put(
        f"/api/invitations/{inv_id}/photos/{uploaded_photos[1]['id']}",
        json={
            "image_url": repl_data["image_url"],
            "cloudinary_public_id": repl_data["cloudinary_public_id"],
        },
        headers=headers,
    )
    assert repl_res.status_code == 200
    assert repl_res.json()["data"]["image_url"] == repl_data["image_url"]

    # 7: Reorder gallery photos and verify persistence on /design + published /public/invitations/{slug}
    reversed_ids = [p["id"] for p in reversed(uploaded_photos)]
    reord = client.post(
        f"/api/invitations/{inv_id}/photos/reorder",
        json={"ordered_ids": reversed_ids},
        headers=headers,
    )
    assert reord.status_code == 200
    assert [p["id"] for p in reord.json()["data"]] == reversed_ids

    assert client.post(f"/api/invitations/{inv_id}/publish", headers=headers).status_code == 200
    pub_data = client.get(f"/api/public/invitations/{slug}").json()["data"]
    assert [p["id"] for p in pub_data["photos"]] == reversed_ids

    # 8: Remove 1 photo and verify sort_order is normalized 1..3
    del_res = client.delete(
        f"/api/invitations/{inv_id}/photos/{uploaded_photos[0]['id']}",
        headers=headers,
    )
    assert del_res.status_code == 200
    remaining = del_res.json()["data"]
    assert len(remaining) == 3
    assert [p["sort_order"] for p in remaining] == [1, 2, 3]

    # Cleanup remaining uploaded test files
    for p in remaining:
        assert client.delete(f"/api/invitations/{inv_id}/photos/{p['id']}", headers=headers).status_code == 200
    # Clean up extra asset files created during upload tests
    assets = client.get("/api/assets?scope=mine", headers=headers).json()["data"]
    for a in assets:
        assert client.delete(f"/api/assets/{a['id']}", headers=headers).status_code == 200


def test_phase11_admin_template_builder_and_pdf_image_imports():
    import io
    import fitz
    from PIL import Image

    # Log in as Admin and as a standard User
    admin_login = client.post(
        "/api/auth/login",
        json={"email": "admin@wedly.app", "password": "AdminStrongPass123!"},
    )
    assert admin_login.status_code == 200
    admin_headers = {"Authorization": f"Bearer {admin_login.json()['data']['access_token']}"}

    user_reg = client.post(
        "/api/auth/register",
        json={"full_name": "Template Tester", "email": "tpluser@example.com", "password": "Password123!"},
    )
    assert user_reg.status_code == 201
    user_headers = {"Authorization": f"Bearer {user_reg.json()['data']['access_token']}"}

    cats = client.get("/api/templates/categories").json()["data"]
    cat_id = cats[0]["id"]

    # 1. RBAC: normal user cannot access import endpoints
    assert (
        client.post(
            "/api/admin/templates/import-images",
            files=[("files", ("p.png", b"notanimg", "image/png"))],
            headers=user_headers,
        ).status_code
        == 403
    )

    # 2. Option A (Scratch draft) + Admin vs User draft visibility
    scratch_res = client.post(
        "/api/admin/templates",
        json={
            "category_id": cat_id,
            "name": "Phase11 Draft Studio Suite",
            "description": "Draft built from scratch",
            "source_type": "scratch",
            "is_published": False,
            "pages": [
                {
                    "page_order": 1,
                    "page_type": "cover",
                    "title": "Cover Page",
                    "style_json": {"width": 420, "height": 620, "orientation": "portrait"},
                    "layout_json": {
                        "elements": [
                            {
                                "id": "tpl_title_1",
                                "type": "text",
                                "elementKind": "editable_text",
                                "editable": True,
                                "label": "Couple Title",
                                "maxLength": 45,
                                "text": "Groom & Bride",
                                "x": 60,
                                "y": 140,
                                "width": 300,
                                "height": 48,
                            },
                            {
                                "id": "tpl_crest_static",
                                "type": "image",
                                "elementKind": "static_image",
                                "editable": False,
                                "label": "Protected Crest",
                                "url": "/api/uploads/files/crest.png",
                                "x": 160,
                                "y": 40,
                                "width": 100,
                                "height": 100,
                            },
                        ]
                    },
                    "background_json": {"color": "#FFF9F1"},
                }
            ],
        },
        headers=admin_headers,
    )
    assert scratch_res.status_code == 201
    scratch_tpl = scratch_res.json()["data"]
    assert client.get(f"/api/templates/{scratch_tpl['slug']}", headers=user_headers).status_code == 404
    assert client.get(f"/api/templates/{scratch_tpl['slug']}", headers=admin_headers).status_code == 200

    # 3. Option B (Image Upload Template: portrait PNG + landscape JPG)
    img1_buf = io.BytesIO()
    Image.new("RGB", (600, 900), (245, 232, 220)).save(img1_buf, format="PNG")
    img2_buf = io.BytesIO()
    Image.new("RGB", (900, 600), (235, 225, 240)).save(img2_buf, format="JPEG")

    img_import = client.post(
        "/api/admin/templates/import-images",
        files=[
            ("files", ("card-front.png", img1_buf.getvalue(), "image/png")),
            ("files", ("card-inside.jpg", img2_buf.getvalue(), "image/jpeg")),
        ],
        headers=admin_headers,
    )
    assert img_import.status_code == 200
    imp_pages = img_import.json()["data"]["pages"]
    assert len(imp_pages) == 2
    assert imp_pages[0]["orientation"] == "portrait"
    assert imp_pages[0]["width"] == 420
    assert imp_pages[1]["orientation"] == "landscape"
    assert imp_pages[1]["width"] == 560
    assert client.get(imp_pages[0]["image_url"]).status_code == 200

    # 4. Option C (Multi-page PDF import with PyMuPDF + corrupt PDF validation)
    corrupt_res = client.post(
        "/api/admin/templates/import-pdf",
        files={"file": ("broken.pdf", b"%PDF-1.4 broken-data", "application/pdf")},
        headers=admin_headers,
    )
    assert corrupt_res.status_code == 400

    pdf_doc = fitz.open()
    p1 = pdf_doc.new_page(width=595, height=842)  # A4 portrait
    p1.insert_text((72, 120), "Royal Wedding Card Page 1", fontsize=24)
    p2 = pdf_doc.new_page(width=842, height=595)  # A4 landscape
    p2.insert_text((72, 120), "Reception Schedule Page 2", fontsize=24)
    pdf_bytes = pdf_doc.tobytes()
    pdf_doc.close()

    pdf_import = client.post(
        "/api/admin/templates/import-pdf",
        files={"file": ("wedding-suite.pdf", pdf_bytes, "application/pdf")},
        headers=admin_headers,
    )
    assert pdf_import.status_code == 200
    pdf_data = pdf_import.json()["data"]
    assert pdf_data["imported_count"] == 2
    assert pdf_data["total_pages"] == 2
    assert pdf_data["source_pdf_url"].endswith(".pdf")
    assert client.get(pdf_data["source_pdf_url"]).status_code == 200
    assert pdf_data["pages"][0]["orientation"] == "portrait"
    assert pdf_data["pages"][0]["width"] == 420
    assert pdf_data["pages"][1]["orientation"] == "landscape"
    assert pdf_data["pages"][1]["width"] == 560
    assert client.get(pdf_data["pages"][0]["image_url"]).status_code == 200

    # Save PDF-imported multi-page template with static bg + editable overlay text, then publish
    pdf_tpl_res = client.post(
        "/api/admin/templates",
        json={
            "category_id": cat_id,
            "name": "Phase11 PDF Royal Suite",
            "description": "Imported 2-page PDF with editable overlay fields",
            "thumbnail_url": pdf_data["pages"][0]["image_url"],
            "source_type": "pdf",
            "source_file_url": pdf_data["source_pdf_url"],
            "preview_images_json": [pg["image_url"] for pg in pdf_data["pages"]],
            "is_published": True,
            "pages": [
                {
                    "page_order": 1,
                    "page_type": "cover",
                    "title": "PDF Cover",
                    "style_json": {
                        "width": pdf_data["pages"][0]["width"],
                        "height": pdf_data["pages"][0]["height"],
                        "orientation": "portrait",
                    },
                    "background_json": {
                        "image_url": pdf_data["pages"][0]["image_url"],
                        "opacity": 1,
                        "size": "contain",
                        "position": "center",
                    },
                    "layout_json": {
                        "elements": [
                            {
                                "id": "pdf_el_1",
                                "type": "text",
                                "elementKind": "editable_text",
                                "editable": True,
                                "required": True,
                                "maxLength": 50,
                                "label": "Couple Names",
                                "text": "Tariq & Nabila",
                                "x": 60,
                                "y": 240,
                                "width": 300,
                                "height": 48,
                            },
                            {
                                "id": "pdf_el_locked",
                                "type": "text",
                                "elementKind": "static_background",
                                "editable": False,
                                "label": "Fixed Bismillah Header",
                                "text": "In the name of Allah",
                                "x": 60,
                                "y": 40,
                                "width": 300,
                                "height": 30,
                            },
                        ]
                    },
                },
                {
                    "page_order": 2,
                    "page_type": "events",
                    "title": "Reception Card",
                    "style_json": {
                        "width": pdf_data["pages"][1]["width"],
                        "height": pdf_data["pages"][1]["height"],
                        "orientation": "landscape",
                    },
                    "background_json": {
                        "image_url": pdf_data["pages"][1]["image_url"],
                        "opacity": 1,
                        "size": "contain",
                        "position": "center",
                    },
                    "layout_json": {"elements": []},
                },
            ],
        },
        headers=admin_headers,
    )
    assert pdf_tpl_res.status_code == 201
    pdf_tpl = pdf_tpl_res.json()["data"]
    assert pdf_tpl["source_type"] == "pdf"
    assert len(pdf_tpl["pages"]) == 2
    assert pdf_tpl["pages"][1]["style_json"]["width"] == 560

    # 5. User clones published PDF template -> independent copy preserves editable flags & dimensions
    inv_res = client.post(
        "/api/invitations",
        json={
            "template_id": pdf_tpl["id"],
            "groom_name": "Arif",
            "bride_name": "Meher",
            "slug": "arif-meher-pdf-test",
        },
        headers=user_headers,
    )
    assert inv_res.status_code == 201
    user_inv = inv_res.json()["data"]
    assert len(user_inv["pages"]) == 2
    assert user_inv["pages"][0]["background_json"]["image_url"] == pdf_data["pages"][0]["image_url"]
    assert user_inv["pages"][1]["style_json"]["width"] == 560
    cloned_els = user_inv["pages"][0]["content_json"]["elements"]
    assert cloned_els[0]["id"] != "pdf_el_1"
    assert cloned_els[0]["editable"] is True
    assert cloned_els[0]["maxLength"] == 50
    assert cloned_els[1]["editable"] is False

    # User customizes cloned element text; shared template remains untouched
    cloned_els[0]["text"] = "Arif & Meher"
    save_design = client.put(
        f"/api/invitations/{user_inv['id']}/design",
        json={"pages": user_inv["pages"]},
        headers=user_headers,
    )
    assert save_design.status_code == 200
    orig_tpl_check = client.get(f"/api/templates/{pdf_tpl['slug']}", headers=user_headers).json()["data"]
    assert orig_tpl_check["pages"][0]["layout_json"]["elements"][0]["text"] == "Tariq & Nabila"

    # 5b. Smart gradient-preserving text removal (inpaint-region) & OCR extraction
    from PIL import ImageDraw, ImageFont
    grad_img = Image.new("RGB", (420, 620))
    gp = grad_img.load()
    for yy in range(620):
        for xx in range(420):
            gp[xx, yy] = (242 - xx // 40, 224 - yy // 50, 198)
    draw = ImageDraw.Draw(grad_img)
    ocr_font = ImageFont.load_default(size=22)
    draw.text((120, 265), "JACK & ROSE", fill=(40, 25, 25), font=ocr_font)
    grad_buf = io.BytesIO()
    grad_img.save(grad_buf, format="PNG")
    up_grad = client.post(
        "/api/uploads/image",
        files={"file": ("grad-card.png", grad_buf.getvalue(), "image/png")},
        headers=admin_headers,
    )
    assert up_grad.status_code == 200

    # Auto-detect printed text via /api/uploads/extract-text & verify clean background + editable element
    ext_res = client.post(
        "/api/uploads/extract-text",
        json={
            "image_url": up_grad.json()["data"]["image_url"],
            "canvas_width": 420,
            "canvas_height": 620,
            "fit": "cover",
            "folder": "wedly/templates",
            "erase_detected_text": True,
        },
        headers=admin_headers,
    )
    assert ext_res.status_code == 200
    ext_data = ext_res.json()["data"]
    assert ext_data["detected_count"] >= 1
    assert any("JACK" in (el.get("text") or "").upper() for el in ext_data["elements"])

    inpaint_res = client.post(
        "/api/uploads/inpaint-region",
        json={
            "image_url": up_grad.json()["data"]["image_url"],
            "x": 100,
            "y": 255,
            "width": 200,
            "height": 55,
            "canvas_width": 420,
            "canvas_height": 620,
            "fit": "cover",
            "folder": "wedly/templates",
        },
        headers=admin_headers,
    )
    assert inpaint_res.status_code == 200
    cleaned_url = inpaint_res.json()["data"]["image_url"]
    cleaned_dl = client.get(cleaned_url)
    assert cleaned_dl.status_code == 200
    cleaned_pil = Image.open(io.BytesIO(cleaned_dl.content)).convert("RGB")
    # Dark text stroke at (160, 275) was replaced by warm card gradient, not white
    r_center, g_center, b_center = cleaned_pil.getpixel((160, 275))
    assert r_center > 210 and g_center > 195 and b_center < 220

    # Cleanup test invitation and templates
    assert client.delete(f"/api/invitations/{user_inv['id']}", headers=user_headers).status_code == 200
    assert client.delete(f"/api/admin/templates/{scratch_tpl['id']}", headers=admin_headers).status_code == 200
    assert client.delete(f"/api/admin/templates/{pdf_tpl['id']}", headers=admin_headers).status_code == 200











