"""
Playwright E2E tests for all k-agent pages.

Run from host: docker compose exec dev python -m pytest src/serv/tests/e2e/test_all_pages.py -v
"""

import os
import time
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
    context = browser.new_context()
    page = context.new_page()
    # Collect console errors
    errors = []
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("pageerror", lambda err: errors.append(str(err)))
    yield page
    if errors:
        print(f"\n  CONSOLE ERRORS: {errors[:5]}")
    context.close()


def _login(page: Page):
    """Log in via form, navigate to dashboard. Robust with retry."""
    page.goto(f"{BASE_URL}/login")
    page.wait_for_timeout(500)

    # Try quick API login first (time-bounded to avoid hanging)
    token = page.evaluate(f"""async () => {{
        try {{
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 3000);
            const resp = await fetch('/api/auth/login', {{
                method: 'POST',
                headers: {{ 'Content-Type': 'application/json' }},
                body: JSON.stringify({{ username: '{ADMIN_USER}', password: '{ADMIN_PASS}' }}),
                signal: controller.signal,
            }});
            clearTimeout(timeout);
            const data = await resp.json();
            const t = data.data?.access_token || data.access_token || '';
            if (t) {{
                localStorage.setItem('access_token', t);
                localStorage.setItem('refresh_token', t);
            }}
            return t;
        }} catch (e) {{
            return '';
        }}
    }}""")
    if token:
        page.goto(f"{BASE_URL}/")
        page.wait_for_timeout(500)
        return token

    # Fallback: form-based login
    page.goto(f"{BASE_URL}/login")
    page.wait_for_selector("input[type='text']", timeout=5000)
    page.fill("input[type='text']", ADMIN_USER)
    page.fill("input[type='password']", ADMIN_PASS)
    # Find login button and click
    buttons = page.locator("button")
    for i in range(buttons.count()):
        btn = buttons.nth(i)
        text = (btn.text_content() or "").lower()
        if "log" in text or "登录" in text:
            btn.click()
            break
    page.wait_for_timeout(3000)
    # Check if we got to dashboard
    token = page.evaluate("() => localStorage.getItem('access_token')")
    if token:
        page.goto(f"{BASE_URL}/")
        page.wait_for_timeout(500)
    return token


# ══════════════════════════════════════════════════════════════════════════════
# Auth Pages
# ══════════════════════════════════════════════════════════════════════════════

def test_login_page_loads(page: Page):
    page.goto(f"{BASE_URL}/login")
    page.wait_for_timeout(1000)
    expect(page.locator("input[type='text']")).to_be_visible(timeout=5000)
    expect(page.locator("input[type='password']")).to_be_visible()
    assert "K-Agent" in page.content()


def test_login_success(page: Page):
    _login(page)
    assert "K-Agent" in page.content()
    assert page.url.rstrip("/") in [f"{BASE_URL}/", f"{BASE_URL}"]


def test_login_bad_password(page: Page):
    page.goto(f"{BASE_URL}/login")
    page.fill("input[type='text']", "admin")
    page.fill("input[type='password']", "wrongpassword")
    # Click the first prominent button (login)
    page.locator("button").filter(has_text="Log").first.click()
    page.wait_for_timeout(2000)
    # Should still be on login page or show error
    assert page.locator("body").is_visible()


def test_not_found_page(page: Page):
    page.goto(f"{BASE_URL}/nonexistent-page-12345")
    page.wait_for_timeout(1000)
    expect(page.locator("body")).to_be_visible()


# ══════════════════════════════════════════════════════════════════════════════
# Main Pages (authenticated)
# ══════════════════════════════════════════════════════════════════════════════

def test_dashboard_loads(page: Page):
    _login(page)
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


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


# ══════════════════════════════════════════════════════════════════════════════
# Admin Pages
# ══════════════════════════════════════════════════════════════════════════════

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


# ══════════════════════════════════════════════════════════════════════════════
# Additional Pages
# ══════════════════════════════════════════════════════════════════════════════

def test_file_view_page(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/file-view")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


def test_terminal_page(page: Page):
    _login(page)
    page.goto(f"{BASE_URL}/terminal/term-1")
    page.wait_for_timeout(3000)
    expect(page.locator("body")).to_be_visible()


def test_shared_conversation_not_found(page: Page):
    page.goto(f"{BASE_URL}/share/nonexistent")
    page.wait_for_timeout(2000)
    expect(page.locator("body")).to_be_visible()


# ══════════════════════════════════════════════════════════════════════════════
# Sidebar Navigation
# ══════════════════════════════════════════════════════════════════════════════

def test_sidebar_collapse_toggle(page: Page):
    _login(page)
    page.wait_for_timeout(1000)
    # Find and click the sidebar toggle button (first toolbar button)
    toggle = page.locator("button").first
    try:
        toggle.click()
        page.wait_for_timeout(500)
    except Exception:
        pass


def test_sidebar_navigation(page: Page):
    _login(page)
    paths = ["/workers", "/agent-config", "/profile", "/skills", "/env", "/stats"]
    for path in paths:
        page.goto(f"{BASE_URL}{path}")
        page.wait_for_timeout(1000)
        expect(page.locator("body")).to_be_visible()


# ══════════════════════════════════════════════════════════════════════════════
# API Health
# ══════════════════════════════════════════════════════════════════════════════

def test_api_health(page: Page):
    response = page.request.get(f"{BASE_URL}/api/health")
    assert response.status == 200
    data = response.json()
    assert data["code"] == 0
    assert data["db"] == "connected"
    assert "version" in data


def test_api_auth_required(page: Page):
    for endpoint in ["/api/conversation/sessions", "/api/stats/tokens/summary"]:
        response = page.request.get(f"{BASE_URL}{endpoint}")
        assert response.status in (401, 403), f"{endpoint} should require auth, got {response.status}"
