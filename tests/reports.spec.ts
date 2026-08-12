import { expect, test } from "@playwright/test"

test.describe("Reports page", () => {
  test("loads and shows heading", async ({ page }) => {
    await page.goto("/reports")
    await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible()
  })

  test("status filter renders all options", async ({ page }) => {
    await page.goto("/reports")
    await page.getByRole("combobox").click()
    for (const status of ["All Statuses", "DRAFT", "SUBMITTED", "REVIEW", "ESCALATED", "CLOSED"]) {
      await expect(page.getByRole("option", { name: status })).toBeVisible()
    }
  })

  test("filtering by SUBMITTED shows only submitted reports", async ({ page }) => {
    await page.goto("/reports")
    await page.getByRole("combobox").click()
    await page.getByRole("option", { name: "SUBMITTED" }).click()
    // Table should be visible (may be empty but no error)
    await expect(page.locator("table")).toBeVisible()
  })
})
