import { test, expect } from "@playwright/test";

test.describe("Authentication Flow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
  });

  test("should display login page with correct elements", async ({ page }) => {
    await expect(page.locator("text=Sovereign Spatial")).toBeVisible();
    await expect(page.locator("label:has-text('Email address')")).toBeVisible();
    await expect(page.locator("label:has-text('Password')")).toBeVisible();
    await expect(page.locator('button:has-text("Sign in")')).toBeVisible();
    await expect(page.locator("text=Admin Login")).toBeVisible();
  });

  test("should show error for invalid credentials", async ({ page }) => {
    await page.fill("label:has-text('Email address') >> input", "invalid@test.com");
    await page.fill("label:has-text('Password') >> input", "wrongpassword");
    await page.click('button:has-text("Sign in")');

    await expect(page.locator("text=The email or password is incorrect")).toBeVisible();
  });

  test("should navigate to signup page", async ({ page }) => {
    await page.click("text=Create one");
    await expect(page).toHaveURL(/.*signup/);
    await expect(page.locator("text=Join the national geospatial data platform")).toBeVisible();
  });

  test("should navigate to admin login", async ({ page }) => {
    await page.click("text=Admin Login");
    await expect(page).toHaveURL(/.*admin\/login/);
    await expect(page.locator("text=Platform Administration")).toBeVisible();
  });
});

test.describe("Sign Up Flow", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/signup");
  });

  test("should display three tab options", async ({ page }) => {
    await expect(page.locator('role=tab[name="Student"]')).toBeVisible();
    await expect(page.locator('role=tab[name="Researcher"]')).toBeVisible();
    await expect(page.locator('role=tab[name="Professional & Organisation"]')).toBeVisible();
  });

  test("should show student form by default", async ({ page }) => {
    await expect(page.locator("label:has-text('Full name')")).toBeVisible();
    await expect(page.locator("label:has-text('Institution / university')")).toBeVisible();
    await expect(page.locator("label:has-text('Student email')")).toBeVisible();
    await expect(page.locator("label:has-text('Program / course')")).toBeVisible();
    await expect(page.locator("label:has-text('Student identity / registration number')")).toBeVisible();
  });

  test("should switch to researcher form", async ({ page }) => {
    await page.click('role=tab[name="Researcher"]');
    await expect(page.locator("label:has-text('Field of study')")).toBeVisible();
    await expect(page.locator("label:has-text('Researcher identity / staff number')")).toBeVisible();
  });

  test("should switch to professional form", async ({ page }) => {
    await page.click('role=tab[name="Professional & Organisation"]');
    await expect(page.locator("label:has-text('Occupation / job title')")).toBeVisible();
    await expect(page.locator("label:has-text('Organisation name')")).toBeVisible();
    await expect(page.locator("label:has-text('Organisation type')")).toBeVisible();
  });

  test("should validate password strength", async ({ page }) => {
    await page.fill("label:has-text('Full name') >> input", "Test User");
    await page.fill("label:has-text('Institution / university') >> input", "Test University");
    await page.fill("label:has-text('Student email') >> input", "test@university.ac.ke");
    await page.fill("label:has-text('Program / course') >> input", "Computer Science");
    await page.fill("label:has-text('Student identity / registration number') >> input", "TEST/2024/001");
    await page.fill("label:has-text('Password') >> input", "weak");
    await page.fill("label:has-text('Confirm password') >> input", "weak");
    await page.check("label:has-text('Terms and Conditions') >> input");

    await page.click('button:has-text("Submit student registration")');

    // Should show password strength error
    await expect(page.locator("text=Password must be at least 8 characters")).toBeVisible();
  });

  test("should require terms acceptance", async ({ page }) => {
    await page.fill("label:has-text('Full name') >> input", "Test User");
    await page.fill("label:has-text('Student email') >> input", "test@university.ac.ke");
    await page.fill("label:has-text('Password') >> input", "StrongPass123");
    await page.fill("label:has-text('Confirm password') >> input", "StrongPass123");
    // Don't check terms

    await page.click('button:has-text("Submit student registration")');

    await expect(page.locator("text=You must accept the Terms and Conditions")).toBeVisible();
  });
});

test.describe("Admin Login", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/admin/login");
  });

  test("should display admin login page", async ({ page }) => {
    await expect(page.locator("text=Platform Administration")).toBeVisible();
    await expect(page.locator("text=Two-factor authentication is enforced")).toBeVisible();
  });

  test("should show error for non-admin email", async ({ page }) => {
    await page.fill("label:has-text('Email address') >> input", "user@test.com");
    await page.fill("label:has-text('Password') >> input", "password123");
    await page.click('button:has-text("Continue to 2FA")');

    await expect(page.locator("text=Admin access required")).toBeVisible();
  });
});

test.describe("Dashboard Access", () => {
  test("should redirect to login when accessing dashboard without auth", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/.*login/);
  });
});