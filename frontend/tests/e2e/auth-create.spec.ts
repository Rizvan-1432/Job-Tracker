import { expect, test } from "@playwright/test";

test("register, login, create vacancy", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Нет аккаунта? Регистрация" }).click();

  const email = `e2e-${Date.now()}@test.local`;
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password (min 8)").fill("password123");
  await page.getByRole("button", { name: "Зарегистрироваться" }).click();

  await expect(page.getByText("Регистрация успешна. Теперь войдите.")).toBeVisible();

  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.getByText("Новая вакансия")).toBeVisible();

  await page.getByPlaceholder("Должность").fill("E2E Frontend");
  await page.getByPlaceholder("Компания").fill("E2E Inc");
  await page.getByRole("button", { name: "Добавить" }).click();

  await expect(page.getByText("E2E Frontend - E2E Inc")).toBeVisible();
});
