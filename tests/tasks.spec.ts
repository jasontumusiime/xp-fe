import { expect, test } from "@playwright/test"

test.describe("Tasks page", () => {
  test("loads and shows heading", async ({ page }) => {
    await page.goto("/tasks")
    await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible()
  })

  test("Create Task button is visible", async ({ page }) => {
    await page.goto("/tasks")
    await expect(page.getByRole("button", { name: "Create Task" })).toBeVisible()
  })

  test("Create Task dialog opens", async ({ page }) => {
    await page.goto("/tasks")
    await page.getByRole("button", { name: "Create Task" }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await expect(page.getByLabel("Title *")).toBeVisible()
    await expect(page.getByLabel("Assign To *")).toBeVisible()
  })

  test("Create Task dialog closes on cancel", async ({ page }) => {
    await page.goto("/tasks")
    await page.getByRole("button", { name: "Create Task" }).click()
    await page.getByRole("button", { name: "Cancel" }).click()
    await expect(page.getByRole("dialog")).not.toBeVisible()
  })

  test("status filter renders all options", async ({ page }) => {
    await page.goto("/tasks")
    await page.getByRole("combobox").first().click()
    for (const status of ["All Statuses", "PENDING", "IN PROGRESS", "COMPLETED"]) {
      await expect(page.getByRole("option", { name: status })).toBeVisible()
    }
  })
})
