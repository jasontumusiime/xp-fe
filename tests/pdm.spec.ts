import { expect, test } from "@playwright/test"

test.describe("PDM page", () => {
  test("loads and shows heading", async ({ page }) => {
    await page.goto("/pdm")
    await expect(page.getByRole("heading", { name: "PDM Monitoring" })).toBeVisible()
  })

  test("KPI cards are visible", async ({ page }) => {
    await page.goto("/pdm")
    await expect(page.getByText("Pending")).toBeVisible()
    await expect(page.getByText("Verified")).toBeVisible()
    await expect(page.getByText("Flagged")).toBeVisible()
  })

  test("Add Beneficiary button is visible", async ({ page }) => {
    await page.goto("/pdm")
    await expect(page.getByRole("button", { name: "Add Beneficiary" })).toBeVisible()
  })

  test("Add Beneficiary dialog opens and has required fields", async ({ page }) => {
    await page.goto("/pdm")
    await page.getByRole("button", { name: "Add Beneficiary" }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await expect(page.getByLabel(/full name/i)).toBeVisible()
    await expect(page.getByLabel(/national id/i)).toBeVisible()
  })

  test("Add Beneficiary dialog closes on cancel", async ({ page }) => {
    await page.goto("/pdm")
    await page.getByRole("button", { name: "Add Beneficiary" }).click()
    await page.getByRole("button", { name: "Cancel" }).click()
    await expect(page.getByRole("dialog")).not.toBeVisible()
  })

  test("search input is visible", async ({ page }) => {
    await page.goto("/pdm")
    await expect(page.getByPlaceholder(/search by name or national id/i)).toBeVisible()
  })

  test("disbursement panel shows placeholder when no beneficiary selected", async ({ page }) => {
    await page.goto("/pdm")
    await expect(page.getByText("Select a beneficiary to view disbursements.")).toBeVisible()
  })
})
