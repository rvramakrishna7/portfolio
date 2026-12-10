import { test, expect } from "@playwright/test";
import { createSessionToken } from "../src/lib/admin/session";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";

const SECRET = "test-admin-session-secret-at-least-32-chars-long-e2e-only";
const SCREENSHOT_DIR = path.join(process.cwd(), "e2e", "screenshots");

test.describe("Startups Outreach Section", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test.beforeEach(async ({ context }) => {
    const token = createSessionToken(SECRET);
    await context.addCookies([
      { name: "__Host-admin", value: token, domain: "localhost", path: "/", secure: true },
      { name: "admin", value: token, domain: "localhost", path: "/" },
    ]);
  });

  test("directory search, 17-category filter, sort, detail view, DM styles, email composer, and inbox flow", async ({
    page,
  }) => {
    await page.goto("/admin");
    await page.locator(".admin-desktop-nav button.admin-nav-startups").click();
    await expect(page.locator('[data-testid="startups-view"]')).toBeVisible();
    await expect(page.locator('[data-testid="startups-directory"]')).toBeVisible();

    // Seeded startups should render
    await expect(page.locator('[data-testid="startup-card-vectorforge"]')).toBeVisible();
    await expect(page.locator('[data-testid="startup-card-ledgerpulse"]')).toBeVisible();

    // Toggle Details view and back to Grid
    await page.getByRole("button", { name: "Details", exact: true }).click();
    await expect(page.locator(".st-cards-details")).toBeVisible();
    await page.getByRole("button", { name: "Grid", exact: true }).click();
    await expect(page.locator(".st-cards-grid")).toBeVisible();

    // Instant search
    await page.locator('[data-testid="startups-search-input"]').fill("LedgerPulse");
    await expect(page.locator('[data-testid="startup-card-ledgerpulse"]')).toBeVisible();
    await expect(page.locator('[data-testid="startup-card-vectorforge"]')).toBeHidden();
    await page.locator('[data-testid="startups-search-input"]').fill("");

    // Filter popover with YC category
    await page.locator('[data-testid="startups-filter-btn"]').click();
    await expect(page.locator('[data-testid="startups-filter-popover"]')).toBeVisible();
    await page.locator('[data-testid="startups-filter-popover"] button:has-text("YC")').first().click();
    await expect(page.locator('[data-testid="startup-card-vectorforge"]')).toBeVisible();
    await expect(page.locator('[data-testid="startup-card-ledgerpulse"]')).toBeHidden();

    // Remove filter chip
    await page.locator(".st-active-chip").click();
    await expect(page.locator('[data-testid="startup-card-ledgerpulse"]')).toBeVisible();

    // Sort A to Z
    await page.locator('[data-testid="startups-sort-select"]').selectOption("az");
    await expect(page.locator(".st-card-name").first()).toHaveText("ClinicaFlow");

    // Open Startup Detail
    await page.locator('[data-testid="startup-card-vectorforge"]').click();
    await expect(page.locator('[data-testid="startup-detail"]')).toBeVisible();
    await expect(page.locator(".st-facts-strip")).toContainText("11-50");
    await expect(page.locator(".st-facts-strip")).toContainText("$2.4M");

    // Open DM composer and check 6 styles
    await page.locator('[data-testid^="dm-btn-"]').first().click();
    await expect(page.locator('[data-testid="startup-composer-modal"]')).toBeVisible();
    await expect(page.locator(".st-dm-style-card")).toHaveCount(6);
    await expect(page.locator('[data-testid="dm-textarea"]')).toContainText("VectorForge");
    await page.getByRole("button", { name: "Close composer" }).click();

    // Open Email composer, check preview + edit + send
    await page.locator('[data-testid^="email-btn-"]').first().click();
    await expect(page.locator('[data-testid="composer-preview-card"]')).toBeVisible();
    await expect(page.locator('[data-testid="composer-subject-input"]')).toHaveValue(/VectorForge/);
    await expect(page.locator('[data-testid="composer-preview-card"]')).toContainText("Some highlights:");
    await expect(page.locator('[data-testid="composer-preview-card"]')).toContainText("PS:");

    await page.locator('[data-testid="composer-edit-toggle"]').click();
    await expect(page.locator('[data-testid="composer-body-textarea"]')).toBeVisible();

    await page.locator('[data-testid="composer-send-btn"]').click();
    await expect(page.locator('[data-testid="startup-composer-modal"]')).toContainText("Email sent via Gmail");
    await page.getByRole("button", { name: "Close composer" }).click();

    // Verify Inbox KPIs updated + Check replies & Run due follow-ups controls
    await page.locator('[data-testid="subnav-inbox"]').click();
    await expect(page.locator('[data-testid="startups-inbox"]')).toBeVisible();
    await expect(page.locator('[data-testid="inbox-kpi-sent"]')).toHaveText("1");
    await page.locator('[data-testid="check-startup-replies-btn"]').click();
    await page.locator('[data-testid="run-followups-btn"]').click();

    // Verify Templates sub-view
    await page.locator('[data-testid="subnav-templates"]').click();
    await expect(page.locator('[data-testid="startups-templates"]')).toBeVisible();
    await page.getByRole("button", { name: "Preview" }).first().click();
    await expect(page.locator(".st-placeholder-chip").first()).toBeVisible();
    await page.getByRole("button", { name: "Close template preview" }).click();

    // Verify Resumes sub-view (4 templates + modal preview)
    await page.locator('[data-testid="subnav-resumes"]').click();
    await expect(page.locator('[data-testid="startups-resumes"]')).toBeVisible();
    await page.locator('[data-testid="resume-preview-general"]').click();
    await expect(page.locator('[data-testid="resume-preview-modal"]')).toBeVisible();
    await page.getByRole("button", { name: "Close resume preview" }).click();

    // Verify Context sub-view (Dashboard + Spatial Canvas)
    await page.locator('[data-testid="subnav-context"]').click();
    await expect(page.locator('[data-testid="startups-context"]')).toBeVisible();
    await page.locator('[data-testid="save-context-btn"]').click();
    await page.locator('[data-testid="context-canvas-toggle"]').click();
    await expect(page.locator('[data-testid="context-canvas-view"]')).toBeVisible();

    // Verify zero forbidden strings or brand leaks in visible text
    const bodyText = await page.locator("body").innerText();
    for (const bad of ["undefined", "NaN", "[object Object]", "Lorem", "TODO", "Invalid Date"]) {
      expect(bodyText).not.toContain(bad);
    }
    expect(bodyText.toLowerCase()).not.toContain("otter");
  });

  test("responsive widths (375, 768, 1024, 1280, 1440), screenshots, and WCAG AA axe in light & dark modes", async ({
    page,
  }) => {
    const widths = [375, 768, 1024, 1280, 1440];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/admin");
      if (width <= 768) {
        await page.locator('.admin-mobile-bottom-bar button:has-text("Startups")').click();
      } else {
        await page.locator(".admin-desktop-nav button.admin-nav-startups").click();
      }
      await expect(page.locator('[data-testid="startups-directory"]')).toBeVisible();

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(hasOverflow, `Horizontal overflow detected at ${width}px`).toBe(false);

      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `startups-${width}.png`),
        fullPage: true,
      });
    }

    // WCAG AA axe scan at 375 and 1440 in both light and dark modes
    for (const theme of ["light", "dark"] as const) {
      for (const width of [375, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/admin");
        await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
        if (width < 768) {
          await page.locator('.admin-mobile-bottom-bar button:has-text("Startups")').click();
        } else {
          await page.locator(".admin-desktop-nav button.admin-nav-startups").click();
        }
        await expect(page.locator('[data-testid="startups-directory"]')).toBeVisible();
        const axeResults = await new AxeBuilder({ page }).analyze();
        expect(axeResults.violations, `Axe violations (${theme} ${width}px)`).toEqual([]);
      }
    }
  });
});
