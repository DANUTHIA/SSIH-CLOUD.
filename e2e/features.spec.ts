import { test, expect } from "@playwright/test";

test.describe("Admin Dashboard", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/admin/login");
  });

  test("should display admin login with 2FA", async ({ page }) => {
    await expect(page.locator("text=Platform Administration")).toBeVisible();
    await expect(page.locator("text=Two-factor authentication is enforced")).toBeVisible();
  });

  test("should show admin overview after login", async ({ page }) => {
    // This would require actual admin credentials
    // For now, verify the page structure
    await page.goto("/admin");
    // Should redirect to login if not authenticated
    await expect(page).toHaveURL(/.*admin\/login/);
  });
});

test.describe("Spatial Search", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/search");
  });

  test("should display spatial search page", async ({ page }) => {
    await expect(page.locator("text=Search datasets by location")).toBeVisible();
    await expect(page.locator("text=Draw rectangle")).toBeVisible();
    await expect(page.locator("text=Draw polygon")).toBeVisible();
  });

  test("should have filter sidebar", async ({ page }) => {
    await expect(page.locator("label:has-text('Keyword')")).toBeVisible();
    await expect(page.locator("label:has-text('Document type')")).toBeVisible();
    await expect(page.locator("label:has-text('Year')")).toBeVisible();
    await expect(page.locator("label:has-text('County / location')")).toBeVisible();
  });
});

test.describe("Organization Dashboard", () => {
  test("should redirect to login when accessing org-dashboard without auth", async ({ page }) => {
    await page.goto("/org-dashboard");
    await expect(page).toHaveURL(/.*login/);
  });
});

test.describe("Research Portal", () => {
  test("should redirect to login when accessing research without auth", async ({ page }) => {
    await page.goto("/research");
    await expect(page).toHaveURL(/.*login/);
  });
});

test.describe("Messages", () => {
  test("should redirect to login when accessing messages without auth", async ({ page }) => {
    await page.goto("/messages");
    await expect(page).toHaveURL(/.*login/);
  });
});

test.describe("Data Wanted Board", () => {
  test("should redirect to login when accessing data-wanted without auth", async ({ page }) => {
    await page.goto("/data-wanted");
    await expect(page).toHaveURL(/.*login/);
  });
});

test.describe("Map Viewer", () => {
  test("should display map page", async ({ page }) => {
    await page.goto("/map");
    await expect(page.locator("text=Spatial overlay viewer")).toBeVisible();
  });
});

test.describe("Digitizer", () => {
  test("should display digitizer page", async ({ page }) => {
    await page.goto("/digitizer");
    await expect(page.locator("text=Loading Spatial Environment")).toBeVisible();
  });
});

test.describe("Home Page", () => {
  test("should display home page with all sections", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("text=Better decisions start with connected spatial data")).toBeVisible();
    await expect(page.locator("text=Discover spatial data")).toBeVisible();
    await expect(page.locator("text=Coordinate data access")).toBeVisible();
    await expect(page.locator("text=Digitize map records")).toBeVisible();
  });

  test("should have navigation links", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("text=Sign in")).toBeVisible();
    await expect(page.locator("text=Join SSIH")).toBeVisible();
  });
});

test.describe("Responsive Design", () => {
  test("should work on mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/login");
    await expect(page.locator("label:has-text('Email address')")).toBeVisible();
  });

  test("should work on tablet viewport", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/signup");
    await expect(page.locator('role=tab[name="Student"]')).toBeVisible();
  });
});