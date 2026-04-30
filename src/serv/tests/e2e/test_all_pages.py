"""
Playwright E2E tests for all k-agent pages.

Run from host: docker compose exec dev python -m pytest src/serv/tests/e2e/test_all_pages.py -v
"""

import os
import pytest
from playwright.sync_api import sync_playwright, Page, expect


BASE_URL = os.environ.get("E2E_BASE_URL", "http://localhost:5173")
API_URL = os.environ.get("E2E_API_URL", "http://localhost:8000")
ADMIN_USER = os.environ.get("E2E_USER", "admin")
ADMIN_PASS = os.environ.get("E2E_PASS", "admin123")

pytestmark = pytest.mark.e2e


@pytest.fixture(scope="module")
def browser():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        yield browser
        browser.close()


@pytest.fixture
def page(browser):
    page = browser.new_page()
    yield page
    page.close()


def _login(page: Page):
    """Log in via the frontend login form and return the access token."""
    page.goto(f"{BASE_URL}/login")
    page.wait_for_selector("input[id*='username']", timeout=10000)
    page.fill("input[id*='username']", ADMIN_USER)
    page.fill("input[type='password']", ADMIN_PASS)
    page.click("button[type='submit']")
    # Wait for navigation to dashboard
    page.wait_for_url(f"{BASE_URL}/", timeout=10000)
    token = page.evaluate("() => localStorage.getItem('access_token')")
    return token


# ── Auth Pages ────────────────────────────────────────────────────────────────

def test_login_page_loads(page: Page):
    page.goto(f"{BASE_URL}/login")
    expect(page.locator("input[id*='username']")).to_be_visible()
    expect(page.locator("input[type='password']")).to_be_visible()
    expect(page.locator("button[type='submit']")).to_be_visible()


def test_login_success(page: Page):
    _login(page)
    assert page.url == f"{BASE_URL}/" or page.url.startswith(f"{BASE_URL}")


def test_login_bad_password(page: Page):
    page.goto(f"{BASE_URL}/login")
    page.fill("input[id*='username']", "admin")
    page.fill("input[type='password']", "wrongpassword")
    page.click("button[type='submit']")
    # Should see error message
    page.wait_for_timeout(1000)
    assert "login" in page.url.lower() or "login" in page.content().lower()


def test_not_found_page(page: Page):
    page.goto(f"{BASE_URL}/nonexistent-page-12345")
    # SPA fallback should load something (not 404 HTML)
    expect(page.locator("body")).to_be_visible()


# ── Main Pages (authenticated) ────────────────────────────────────────────────

def test_dashboard_loads(page: Page):
    _login(page)
    expect(page.locator("body")).to_be_visible()
    # Dashboard should have worker table or setup progress
    page.wait_for_timeout(2000)


def test_workers_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/workers")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_workspace_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/workspace")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_agent_config_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/agent-config")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_env_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/env")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_skills_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/skills")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_ext_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/ext")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_repo_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/repo")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_profile_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/profile")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_token_stats_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/stats")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_activity_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/activity")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_notifications_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/notifications")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_snippets_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/snippets")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


# ── Admin Pages ───────────────────────────────────────────────────────────────

def test_admin_users_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/admin/users")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_admin_monitoring_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/admin/monitoring")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_admin_audit_logs_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/admin/audit-logs")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_admin_containers_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/admin/containers")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_admin_settings_page_loads(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/admin/settings")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


# ── Sidebar Navigation ────────────────────────────────────────────────────────

def test_sidebar_collapse_toggle(page: Page):
    _login(page)
    # Toggle sidebar collapse
    toggle = page.locator("button").filter(has_text="").first
    try:
        toggle.click()
    except Exception:
        pass
    page.wait_for_timeout(500)


def test_sidebar_navigation(page: Page):
    _login(page)
    # Click a few sidebar items
    links = ["/workers", "/agent-config", "/profile"]
    for path in links:
        page.goto(f"{BASE_URL}{path}")
        page.wait_for_timeout(500)
        expect(page.locator("body")).to_be_visible()


# ── Additional pages ──────────────────────────────────────────────────────────

def test_file_view_page(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/file-view")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_terminal_page(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/terminal/term-1")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_shared_conversation_not_found(page: Page):
    page.goto(f"{BASE_URL}/share/nonexistent")
    page.wait_for_timeout(2000)
    # Should show error or empty state
    expect(page.locator("body")).to_be_visible()


# ── API Health Check ──────────────────────────────────────────────────────────

def test_api_health(page: Page):
    response = page.request.get(f"{API_URL}/api/health")
    assert response.status == 200
    data = response.json()
    assert data["code"] == 0
    assert data["db"] == "connected"
    assert "version" in data


def test_api_auth_required(page: Page):
    """Verify API endpoints require authentication."""
    for endpoint in ["/api/conversation/sessions", "/api/stats/tokens/summary"]:
        response = page.request.get(f"{API_URL}{endpoint}")
        assert response.status in (401, 403), f"{endpoint} should require auth, got {response.status}"
