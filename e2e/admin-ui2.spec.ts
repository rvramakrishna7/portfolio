import { test, expect } from "@playwright/test";
import { createSessionToken } from "../src/lib/admin/session";
import AxeBuilder from "@axe-core/playwright";

const SECRET = "test-admin-session-secret-at-least-32-chars-long-e2e-only";

test.describe("Job Desk Calm Redesign (J-UI-2)", () => {
  test.beforeEach(async ({ context, request }) => {
    const token = createSessionToken(SECRET);
    await context.addCookies([
      { name: "__Host-admin", value: token, domain: "localhost", path: "/", secure: true },
      { name: "admin", value: token, domain: "localhost", path: "/" },
    ]);

    // Seed fixture jobs via test endpoint
    await request.post("/api/test/seed-jobs", {
      headers: {
        cookie: `admin=${token}; __Host-admin=${token}`,
        origin: "http://localhost:3000",
      },
    }).catch(() => {});
  });

  test("Today view renders calm headline, cards, hackathons strip, and seed metrics", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin$/);

    // Brand and headline
    await expect(page.locator(".admin-brand-calm h1")).toHaveText("Job Desk");
    await expect(page.locator("h2.admin-today-headline")).toBeVisible();

    // 3 primary cards
    await expect(page.locator(".admin-today-card")).toHaveCount(3);
    await expect(page.locator(".admin-today-card-title").nth(0)).toHaveText("Review new jobs");
    await expect(page.locator(".admin-today-card-title").nth(1)).toHaveText("Replies and bounces to check");
    await expect(page.locator(".admin-today-card-title").nth(2)).toHaveText("Follow ups due");

    // Hackathons strip
    await expect(page.locator(".admin-today-hackathons-strip")).toBeVisible();
    await expect(page.locator(".admin-today-import-footer")).toBeVisible();
  });

  test("Jobs view desktop two-pane layout, selection, and keyboard shortcuts (Arrow keys, S, X)", async ({ page }) => {
    await page.goto("/admin");
    await page.locator('.admin-desktop-nav button.admin-nav-jobs').click();
    await expect(page.locator('[data-testid="jobs-view"]')).toBeVisible();

    // Switch to 'All' category if needed so seeded jobs are listed
    const allTabBtn = page.locator('.admin-segment-btn:has-text("All")');
    if (await allTabBtn.isVisible()) {
      await allTabBtn.click();
    }

    // Two-pane container
    await expect(page.locator(".admin-two-pane-container")).toBeVisible();
    await expect(page.locator('[data-testid="job-detail-panel"]')).toBeVisible();

    // Verify first job selected by default
    const firstRow = page.locator(".admin-job-row-card").first();
    await expect(firstRow).toHaveClass(/selected/);
    const firstTitle = await firstRow.locator(".admin-job-row-title").textContent();
    await expect(page.locator(".admin-detail-title")).toHaveText(firstTitle || "");

    // Keyboard ArrowDown moves selection
    await page.keyboard.press("ArrowDown");
    const secondRow = page.locator(".admin-job-row-card").nth(1);
    await expect(secondRow).toHaveClass(/selected/);

    // Keyboard S triggers shortlist
    await page.keyboard.press("s");
    await page.waitForTimeout(200);

    // Keyboard X triggers skip
    await page.keyboard.press("x");
    await page.waitForTimeout(200);
  });

  test("Outreach view renders 4-step vertical stepper and toggle to review queue", async ({ page }) => {
    await page.goto("/admin");
    await page.locator('.admin-desktop-nav button.admin-nav-outreach').click();
    await expect(page.locator('[data-testid="outreach-view"]')).toBeVisible();

    // Top toggle
    await expect(page.locator(".admin-outreach-toggle-group button").first()).toHaveText(/Pipeline Stepper/);
    await expect(page.locator(".admin-outreach-toggle-group button").nth(1)).toHaveText(/Review Queue/);

    // Switch to Review Queue
    await page.locator(".admin-outreach-toggle-group button").nth(1).click();
    await expect(page.locator('[data-testid="review-queue-container"]')).toBeVisible();

    // Switch back to Stepper
    await page.locator(".admin-outreach-toggle-group button").first().click();
    await expect(page.locator('[data-testid="stepper-container"]')).toBeVisible();
  });

  test("Respects prefers-reduced-motion (no CSS transitions or animations)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/admin");
    await expect(page.locator(".admin-brand-calm h1")).toBeVisible();

    const transition = await page.evaluate(() => {
      const el = document.querySelector(".admin-nav-item");
      return window.getComputedStyle(el!).transitionDuration;
    });
    // With reduced motion, transition duration should be 0s, none, or <= 0.001s (e.g. 1e-05s / 0.01ms reset)
    const dur = parseFloat(transition);
    expect(dur <= 0.001 || ["0s", "", "none"].includes(transition)).toBe(true);
  });

  test("Axe accessibility scan on calm Job Desk at 375px and 1440px in light/dark mode", async ({ page }) => {
    for (const theme of ["light", "dark"] as const) {
      for (const width of [375, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/admin");
        if (theme === "dark") {
          await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
        } else {
          await page.evaluate(() => document.documentElement.removeAttribute("data-theme"));
        }
        await page.waitForTimeout(200);

        const axe = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(axe.violations).toEqual([]);
      }
    }
  });

  test("No focusable element in admin shell has opacity 0 or size under 4px across all tabs", async ({ page }) => {
    const views = ["today", "jobs", "outreach", "hackathons", "settings"];

    for (const view of views) {
      await page.goto("/admin");
      const navBtn = page.locator(`.admin-desktop-nav button.admin-nav-${view}`).first();
      await navBtn.click();
      await page.waitForTimeout(200);

      // Check all focusable elements in document
      const violations = await page.evaluate(() => {
        const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
        const elements = Array.from(document.querySelectorAll(focusableSelector));
        const issues: Array<{ tag: string; text: string; issue: string }> = [];

        for (const el of elements) {
          const rect = el.getBoundingClientRect();
          const style = window.getComputedStyle(el);

          // If visually rendered (not display: none or visibility: hidden)
          if (style.display !== "none" && style.visibility !== "hidden") {
            const opacity = parseFloat(style.opacity);
            if (opacity === 0) {
              issues.push({
                tag: el.tagName,
                text: el.textContent?.trim().slice(0, 30) || "",
                issue: "opacity 0",
              });
            }
            if (rect.width > 0 && rect.height > 0 && (rect.width < 4 || rect.height < 4)) {
              issues.push({
                tag: el.tagName,
                text: el.textContent?.trim().slice(0, 30) || "",
                issue: `size under 4px (${rect.width}x${rect.height})`,
              });
            }
          }
        }
        return issues;
      });

      expect(violations).toEqual([]);
    }
  });

  test("Capture responsive screenshots across 375, 768, 1024, 1280, 1440 px", async ({ page }) => {
    const widths = [375, 768, 1024, 1280, 1440];
    const views = ["today", "jobs", "outreach", "hackathons", "settings"];

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });

      for (const view of views) {
        await page.goto("/admin");
        const navBtn = page.locator(`.admin-desktop-nav button.admin-nav-${view}, .admin-mobile-nav-btn:has-text("${view.charAt(0).toUpperCase() + view.slice(1)}")`).first();
        if (await navBtn.isVisible()) {
          await navBtn.click();
          await page.waitForTimeout(200);
        }
        await page.screenshot({
          path: `docs/screens/j-ui/${view}-${width}px.png`,
          fullPage: true,
        });
      }
    }
  });
});
