import { expect, test } from "@playwright/test"

test.describe("Admin pages", () => {
  test.describe("Users", () => {
    test("loads and shows heading", async ({ page }) => {
      await page.goto("/admin/users")
      await expect(page.getByRole("heading", { name: "Users" })).toBeVisible()
    })

    test("Add User button is visible", async ({ page }) => {
      await page.goto("/admin/users")
      await expect(page.getByRole("button", { name: "Add User" })).toBeVisible()
    })

    test("table shows at least the superuser", async ({ page }) => {
      await page.goto("/admin/users")
      await expect(page.locator("table")).toBeVisible()
      // At minimum the logged-in superuser should appear
      await expect(page.locator("tbody tr").first()).toBeVisible()
    })

    test("role filter works", async ({ page }) => {
      await page.goto("/admin/users")
      await page.getByRole("combobox").click()
      await expect(page.getByRole("option", { name: "HQ_ADMIN" })).toBeVisible()
      await expect(page.getByRole("option", { name: "AGENT" })).toBeVisible()
    })
  })

  test.describe("Categories", () => {
    test("loads and shows heading", async ({ page }) => {
      await page.goto("/admin/categories")
      await expect(page.getByRole("heading", { name: "Categories" })).toBeVisible()
    })
  })

  test.describe("Locations", () => {
    test("loads and shows heading", async ({ page }) => {
      await page.goto("/admin/locations")
      await expect(page.getByRole("heading", { name: /location/i })).toBeVisible()
    })
  })

  test.describe("Audit Logs", () => {
    test("loads and shows heading", async ({ page }) => {
      await page.goto("/admin/audit-logs")
      await expect(page.getByRole("heading", { name: "Audit Logs" })).toBeVisible()
    })

    test("entity type filter is visible", async ({ page }) => {
      await page.goto("/admin/audit-logs")
      await expect(page.getByRole("combobox")).toBeVisible()
    })
  })
})

test.describe("Dashboard", () => {
  test("loads and shows KPI cards", async ({ page }) => {
    await page.goto("/dashboard")
    await expect(page.getByRole("heading", { name: "Intelligence Dashboard" })).toBeVisible()
    await expect(page.getByText("Total Reports")).toBeVisible()
    await expect(page.getByText("Agents Online")).toBeVisible()
  })
})

test.describe("Devices page", () => {
  test("loads and shows heading", async ({ page }) => {
    await page.goto("/devices")
    await expect(page.getByRole("heading", { name: "Devices" })).toBeVisible()
  })

  test("Add Device button is visible", async ({ page }) => {
    await page.goto("/devices")
    await expect(page.getByRole("button", { name: "Add Device" })).toBeVisible()
  })
})

test.describe("Alerts page", () => {
  test("loads and shows heading", async ({ page }) => {
    await page.goto("/alerts")
    await expect(page.getByRole("heading", { name: "Alerts & Incidents" })).toBeVisible()
  })

  test("shows empty state when no alerts", async ({ page }) => {
    await page.goto("/alerts")
    await expect(page.getByText("No alerts yet")).toBeVisible()
  })
})
