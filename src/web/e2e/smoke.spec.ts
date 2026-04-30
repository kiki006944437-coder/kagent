import { test, expect } from "@playwright/test";

test.describe("K-Agent Smoke Tests", () => {
  test("login page loads and shows form", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator("text=Log In")).toBeVisible();
    await expect(page.locator("input[placeholder='Username']")).toBeVisible();
    await expect(page.locator("input[placeholder='Password']")).toBeVisible();
  });

  test("login fails with bad credentials", async ({ page }) => {
    await page.goto("/login");
    await page.fill("input[placeholder='Username']", "wronguser");
    await page.fill("input[placeholder='Password']", "wrongpass");
    await page.click("button:has-text('Log In')");
    await expect(page.locator("text=Invalid username or password")).toBeVisible({ timeout: 10000 });
  });

  test("login succeeds with admin credentials", async ({ page }) => {
    await page.goto("/login");
    await page.fill("input[placeholder='Username']", "admin");
    await page.fill("input[placeholder='Password']", "admin123");
    await page.click("button:has-text('Log In')");
    await expect(page).toHaveURL(/^\/($|dashboard|\?)/, { timeout: 10000 });
    await expect(page.locator("text=Dashboard").or(page.locator("text=Workers"))).toBeVisible({ timeout: 10000 });
  });

  test("dashboard shows workers or onboarding", async ({ page }) => {
    await page.goto("/login");
    await page.fill("input[placeholder='Username']", "admin");
    await page.fill("input[placeholder='Password']", "admin123");
    await page.click("button:has-text('Log In')");
    await page.waitForURL(/^\//, { timeout: 10000 });
    // Should see either worker table or onboarding
    const hasContent = await Promise.race([
      page.locator("text=Workers").waitFor({ timeout: 8000 }).then(() => true),
      page.locator("text=Welcome to K-Agent").waitFor({ timeout: 8000 }).then(() => true),
      page.locator("text=Setup Progress").waitFor({ timeout: 8000 }).then(() => true),
    ]).catch(() => false);
    expect(hasContent).toBe(true);
  });

  test("navigate to all major pages", async ({ page }) => {
    await page.goto("/login");
    await page.fill("input[placeholder='Username']", "admin");
    await page.fill("input[placeholder='Password']", "admin123");
    await page.click("button:has-text('Log In')");
    await page.waitForURL(/^\//, { timeout: 10000 });

    const pages = ["/workers", "/agent-config", "/env", "/skills", "/repo", "/ext", "/profile"];
    for (const path of pages) {
      await page.goto(path);
      await expect(page.locator("body")).toBeVisible();
      // No crash/error — page loaded
    }
  });

  test("register tab shows form", async ({ page }) => {
    await page.goto("/login");
    await page.click("text=Register");
    await expect(page.locator("button:has-text('Register')")).toBeVisible();
    await expect(page.locator("input[placeholder='Username']")).toBeVisible();
  });
});
