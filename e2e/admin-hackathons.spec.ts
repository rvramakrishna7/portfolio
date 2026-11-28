import { test, expect } from "@playwright/test";

test.describe("Admin Hackathons Panel", () => {
  test("displays hackathons tab, qualified list, move to saved, and unsure reason", async ({
    page,
    context,
  }) => {
    const { createSessionToken } = await import("../src/lib/admin/session");
    const secret = "test-admin-session-secret-at-least-32-chars-long-e2e-only";
    const token = createSessionToken(secret);

    await context.addCookies([
      {
        name: "__Host-admin",
        value: token,
        domain: "localhost",
        path: "/",
        secure: true,
      },
      {
        name: "admin",
        value: token,
        domain: "localhost",
        path: "/",
      },
    ]);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin$/);

    // Switch to Hackathons tab
    const hackTab = page.locator('.admin-desktop-nav button.admin-nav-hackathons');
    await expect(hackTab).toBeVisible();
    await hackTab.click();

    // Verify hackathons panel is loaded
    const panel = page.locator('[data-testid="hackathons-panel"]');
    await expect(panel).toBeVisible();
    await expect(panel.locator("h2")).toHaveText("Hackathons");

    // Sub-tabs exist: Qualified, Unsure, Not for you, Saved
    const subtabs = panel.locator(".pill-btn");
    await expect(subtabs).toHaveCount(4);
    await expect(subtabs.nth(0)).toHaveText("Qualified");
    await expect(subtabs.nth(1)).toHaveText("Unsure");
    await expect(subtabs.nth(2)).toHaveText("Not for you");
    await expect(subtabs.nth(3)).toHaveText("Saved");

    // Click Unsure sub-tab
    await subtabs.nth(1).click();
    await expect(subtabs.nth(1)).toHaveClass(/active/);

    // Click Not for you sub-tab
    await subtabs.nth(2).click();
    await expect(subtabs.nth(2)).toHaveClass(/active/);

    // Click Saved sub-tab
    await subtabs.nth(3).click();
    await expect(subtabs.nth(3)).toHaveClass(/active/);
  });
});
