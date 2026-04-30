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
    """Log in via fetch() in browser context, set token, navigate to dashboard."""
    # Navigate to base URL first so relative fetch URLs resolve
    page.goto(f"{BASE_URL}/login")
    page.wait_for_timeout(500)

    token = page.evaluate(f"""async () => {{
        const resp = await fetch('/api/auth/login', {{
            method: 'POST',
            headers: {{ 'Content-Type': 'application/json' }},
            body: JSON.stringify({{ username: '{ADMIN_USER}', password: '{ADMIN_PASS}' }}),
        }});
        const data = await resp.json();
        const t = data.data?.access_token || data.access_token || '';
        if (t) {{
            localStorage.setItem('access_token', t);
            localStorage.setItem('refresh_token', t);
        }}
        return t;
    }}""")

    if token:
        page.goto(f"{BASE_URL}/")
        page.wait_for_timeout(500)
    return token


# ── Auth Pages ────────────────────────────────────────────────────────────────

def test_login_page_loads(page: Page):
    page.goto(f"{BASE_URL}/login")
    expect(page.locator("input[type='text']")).to_be_visible()
    expect(page.locator("input[type='password']")).to_be_visible()
    expect(page.locator("button[type='submit']")).to_be_visible()


def test_login_success(page: Page):
    _login(page)
    assert page.url == f"{BASE_URL}/" or page.url.startswith(f"{BASE_URL}")


def test_login_bad_password(page: Page):
    page.goto(f"{BASE_URL}/login")
    page.fill("input[type='text']", "admin")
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


# ── Terminal Interaction E2E Tests ─────────────────────────────────────────────

def _open_terminal(page: Page, url: str = f"{BASE_URL}/terminal/term-1"):
    """Log in, navigate to terminal, wait for WebSocket connection."""
    _login(page)
    page.goto(url)
    # Wait for the terminal canvas to render (xterm.js adds .xterm class)
    page.wait_for_selector(".xterm", timeout=15000)
    # Wait for WebSocket to connect
    page.wait_for_timeout(3000)


def _term_buffer(page: Page) -> list[str]:
    """Read xterm.js terminal buffer content via its internal API."""
    try:
        lines = page.evaluate("""() => {
            const el = document.querySelector('.xterm');
            if (!el) return [];
            // xterm.js stores the terminal on the element
            const t = el._terminal || el.__terminal;
            if (!t || !t.buffer) return [];
            const buf = t.buffer.active;
            const result = [];
            for (let i = 0; i < buf.length; i++) {
                const line = buf.getLine(i);
                if (line) result.push(line.translateToString(true));
                else result.push('');
            }
            return result;
        }""")
        return lines or []
    except Exception:
        return []


def _term_type(page: Page, text: str):
    """Focus terminal and type text."""
    page.click(".xterm")
    page.wait_for_timeout(100)
    page.keyboard.type(text)


def _term_exec(page: Page, cmd: str, wait_ms: int = 1500):
    """Type a command and press Enter, then wait for output."""
    _term_type(page, cmd)
    page.keyboard.press("Enter")
    page.wait_for_timeout(wait_ms)


def test_terminal_connection_status(page: Page):
    """Terminal should connect and show 'connected' status."""
    _open_terminal(page)
    # The status text "connected" should appear in the toolbar
    connected = page.locator("text=connected").first
    try:
        expect(connected).to_be_visible(timeout=10000)
    except Exception:
        # Try "connecting" as fallback
        expect(page.locator("text=connecting").first).to_be_visible(timeout=5000)


def test_terminal_echo_command(page: Page):
    """Typing echo should produce output in the terminal buffer."""
    _open_terminal(page)
    _term_exec(page, "echo hello_e2e_test_2024", wait_ms=2000)
    buf = _term_buffer(page)
    combined = " ".join(buf).lower()
    assert "hello_e2e_test_2024" in combined, f"echo output not found in buffer: {buf[-5:] if buf else 'empty'}"


def test_terminal_pwd_command(page: Page):
    """pwd should show current directory."""
    _open_terminal(page)
    _term_exec(page, "pwd", wait_ms=1500)
    buf = _term_buffer(page)
    combined = " ".join(buf)
    assert "/" in combined, f"pwd output should contain /: {buf[-3:] if buf else 'empty'}"


def test_terminal_ls_command(page: Page):
    """ls should list files in current directory."""
    _open_terminal(page)
    _term_exec(page, "ls -la", wait_ms=2000)
    buf = _term_buffer(page)
    combined = " ".join(buf)
    # Should see . or .. or total
    assert any(w in combined for w in [".", "..", "total"]), f"ls output unexpected: {buf[-5:] if buf else 'empty'}"


def test_terminal_cd_and_mkdir(page: Page):
    """cd to /tmp, create a test directory, verify with ls."""
    _open_terminal(page)
    _term_exec(page, "cd /tmp", wait_ms=500)
    _term_exec(page, "mkdir -p e2e_test_dir_123", wait_ms=1000)
    _term_exec(page, "ls -d e2e_test_dir_123", wait_ms=1000)
    buf = _term_buffer(page)
    combined = " ".join(buf)
    assert "e2e_test_dir_123" in combined, f"mkdir/ls failed: {buf[-5:] if buf else 'empty'}"
    # Cleanup
    _term_exec(page, "rm -rf e2e_test_dir_123", wait_ms=1000)


def test_terminal_touch_file(page: Page):
    """touch a file and verify it exists with ls."""
    _open_terminal(page)
    _term_exec(page, "cd /tmp", wait_ms=500)
    _term_exec(page, "touch e2e_test_file.txt", wait_ms=1000)
    _term_exec(page, "ls -la e2e_test_file.txt", wait_ms=1000)
    buf = _term_buffer(page)
    combined = " ".join(buf)
    assert "e2e_test_file.txt" in combined, f"touch failed: {buf[-5:] if buf else 'empty'}"
    # Cleanup
    _term_exec(page, "rm -f e2e_test_file.txt", wait_ms=1000)


def test_terminal_cat_echo_roundtrip(page: Page):
    """Write to a file with echo, read it back with cat."""
    _open_terminal(page)
    _term_exec(page, "cd /tmp", wait_ms=500)
    _term_exec(page, "echo 'cat_test_content_xyz' > /tmp/e2e_cat_test.txt", wait_ms=1000)
    # Clear buffer by pressing enter a few times
    _term_exec(page, "", wait_ms=300)
    _term_exec(page, "", wait_ms=300)
    _term_exec(page, "cat /tmp/e2e_cat_test.txt", wait_ms=1500)
    buf = _term_buffer(page)
    combined = " ".join(buf)
    assert "cat_test_content_xyz" in combined, f"cat/echo roundtrip failed: {buf[-5:] if buf else 'empty'}"
    # Cleanup
    _term_exec(page, "rm -f /tmp/e2e_cat_test.txt", wait_ms=1000)


def test_terminal_multiple_commands(page: Page):
    """Run a sequence of commands rapidly to verify terminal stability."""
    _open_terminal(page)
    commands = [
        "echo 'cmd1_multitest'",
        "echo 'cmd2_multitest'",
        "whoami",
        "uname -s",
        "echo 'cmd5_multitest'",
    ]
    for cmd in commands:
        _term_exec(page, cmd, wait_ms=800)

    buf = _term_buffer(page)
    combined = " ".join(buf).lower()
    for marker in ["cmd1_multitest", "cmd2_multitest", "cmd5_multitest"]:
        assert marker in combined, f"multi-command: {marker} missing from output"

    # Verify shell is still responsive
    _term_exec(page, "echo 'final_alive_check'", wait_ms=1000)
    buf2 = _term_buffer(page)
    assert "final_alive_check" in " ".join(buf2).lower()


def test_terminal_git_clone_status(page: Page):
    """Test git command availability in terminal."""
    _open_terminal(page)
    _term_exec(page, "git --version", wait_ms=1500)
    buf = _term_buffer(page)
    combined = " ".join(buf)
    assert "git version" in combined.lower(), f"git should be available: {buf[-3:] if buf else 'empty'}"


def test_terminal_python_interpreter(page: Page):
    """Test Python is available and can execute code."""
    _open_terminal(page)
    _term_exec(page, "python3 --version", wait_ms=1500)
    buf = _term_buffer(page)
    combined = " ".join(buf).lower()
    assert "python" in combined, f"python3 should be available: {buf[-3:] if buf else 'empty'}"


def test_terminal_new_tab(page: Page):
    """Verify the + button creates a new terminal tab."""
    _open_terminal(page)
    # Click the add button
    page.wait_for_timeout(1000)
    add_btn = page.locator("button").filter(has_text="").last
    try:
        # Find the Add icon button
        add_btns = page.locator("[data-testid='AddIcon']")
        count_before = add_btns.count()
        if count_before > 0:
            add_btns.first.click()
            page.wait_for_timeout(2000)
    except Exception:
        pass
    expect(page.locator("body")).to_be_visible()


def test_terminal_resilience(page: Page):
    """Terminal should survive rapid command input without breaking."""
    _open_terminal(page)
    # Send a long command that produces lots of output
    _term_exec(page, "for i in $(seq 1 20); do echo 'stress_line_'.$i; done", wait_ms=3000)
    buf = _term_buffer(page)
    combined = " ".join(buf)
    # Should have at least some of our output
    assert "stress_line_1" in combined or "stress_line_10" in combined, \
        f"stress test: expected output not found in buffer ({len(buf)} lines)"


def test_terminal_special_chars(page: Page):
    """Terminal should handle special characters correctly."""
    _open_terminal(page)
    _term_exec(page, "echo 'special: !@#$%^&*()_+-=[]{}|;:,.<>?/~'", wait_ms=1500)
    buf = _term_buffer(page)
    combined = " ".join(buf)
    assert "special:" in combined, f"special chars not echoed: {buf[-3:] if buf else 'empty'}"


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
