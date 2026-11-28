import { test, expect } from "@playwright/test";

test.describe("Admin Settings - Telegram Channels", () => {
  test("add and remove telegram channel in settings without live network", async ({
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
    await expect(page.locator(".admin-brand h1")).toHaveText("Ramakrishna Job Desk");

    // Click Settings tab
    await page.locator('.admin-desktop-nav button.admin-nav-settings').click();
    await expect(page.locator(".admin-panel-header h2")).toHaveText("Settings");

    // Channels card should be visible
    const channelsCard = page.locator('[data-testid="channels-card"]');
    await expect(channelsCard).toBeVisible();

    // Fill in a new test channel
    const testUsername = "e2e_test_channel";
    await page.fill("#channel-username-input", `@${testUsername}`);
    await page.fill("#channel-title-input", "E2E Test Channel");
    await page.click('button:has-text("Add channel")');

    // Verify it appears in the list
    const newItem = page.locator(`[data-channel-username="${testUsername}"]`);
    await expect(newItem).toBeVisible();
    await expect(newItem).toContainText(`@${testUsername}`);
    await expect(newItem).toContainText("E2E Test Channel");

    // Click Remove on the newly added channel
    const removeBtn = newItem.locator('button:has-text("Remove")');
    await removeBtn.click();

    // Verify it is removed
    await expect(newItem).not.toBeVisible();

    // Web Search Discovery card should display active provider and usage
    const searchCard = page.locator('[data-testid="search-discovery-card"]');
    await expect(searchCard).toBeVisible();
    await expect(searchCard.locator(".admin-connection-badge").first()).toContainText("Provider:");
    await expect(searchCard.locator(".admin-connection-badge").nth(1)).toContainText("queries today");
  });
});
