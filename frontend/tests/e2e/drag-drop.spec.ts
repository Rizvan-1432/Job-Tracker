import { expect, test } from "@playwright/test";

test("drag vacancy from applied to interview", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Нет аккаунта? Регистрация" }).click();
  const email = `drag-${Date.now()}@test.local`;
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password (min 8)").fill("password123");
  await page.getByRole("button", { name: "Зарегистрироваться" }).click();
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.getByText("Новая вакансия")).toBeVisible();

  await page.getByPlaceholder("Должность").fill("Drag Vacancy");
  await page.getByPlaceholder("Компания").fill("Drag Inc");
  await page.locator('select.input').first().selectOption("applied");
  await page.getByRole("button", { name: "Добавить" }).click();

  const appliedColumn = page.getByTestId("kanban-column-applied");
  await expect(appliedColumn.getByText("Drag Vacancy - Drag Inc")).toBeVisible();

  const card = appliedColumn.locator(".vacancy-item", { hasText: "Drag Vacancy - Drag Inc" });
  const interviewColumn = page.getByTestId("kanban-column-interview");
  await card.dragTo(interviewColumn);

  await expect(interviewColumn.getByText("Drag Vacancy - Drag Inc")).toBeVisible();
});
