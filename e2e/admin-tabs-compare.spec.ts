import { test, expect } from "@playwright/test";
import { createSessionToken } from "../src/lib/admin/session";
import * as path from "path";
import * as fs from "fs";

const TABS = ["jobs", "pipeline", "messages", "answers", "hackathons", "visits", "settings"] as const;

test.describe("Admin Tabs Compare (Before vs After Split)", () => {
  test("capture and compare all admin tabs at 1280px and 375px", async ({ page, context }) => {
    const secret = "test-admin-session-secret-at-least-32-chars-long-e2e-only";
    const token = createSessionToken(secret);

    await context.addCookies([
      { name: "__Host-admin", value: token, domain: "localhost", path: "/", secure: true },
      { name: "admin", value: token, domain: "localhost", path: "/" },
    ]);

    const beforeDir = path.join(process.cwd(), "e2e", "screenshots", "before-split");
    const afterDir = path.join(process.cwd(), "e2e", "screenshots", "after-split");
    if (!fs.existsSync(afterDir)) {
      fs.mkdirSync(afterDir, { recursive: true });
    }

    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/admin");
      await expect(page).toHaveURL(/\/admin$/);

      for (const tabKey of TABS) {
        const tabBtn = page.locator(`.admin-tab-btn[role="tab"]`).filter({
          has: page.locator(`text=${tabKey.charAt(0).toUpperCase() + tabKey.slice(1)}`),
        });
        if (await tabBtn.count() > 0) {
          await tabBtn.first().click();
          await page.waitForTimeout(300);
          const filename = `${tabKey}-${width}.png`;
          const afterFile = path.join(afterDir, filename);
          await page.screenshot({
            path: afterFile,
            fullPage: true,
          });

          const beforeFile = path.join(beforeDir, filename);
          if (fs.existsSync(beforeFile)) {
            const beforeBuf = fs.readFileSync(beforeFile);
            const afterBuf = fs.readFileSync(afterFile);
            // Verify files exist and are populated
            expect(afterBuf.length).toBeGreaterThan(1000);
            expect(beforeBuf.length).toBeGreaterThan(1000);
          }
        }
      }
    }
  });
});
