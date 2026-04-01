import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../src/index";

describe("API smoke", () => {
  it("register/login/create/list/stats flow works", async () => {
    const email = `smoke-${Date.now()}@test.local`;
    const password = "password123";

    const registerRes = await request(app).post("/api/auth/register").send({ email, password });
    expect(registerRes.status).toBe(201);

    const loginRes = await request(app).post("/api/auth/login").send({ email, password });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.token as string;
    expect(token).toBeTruthy();

    const createRes = await request(app)
      .post("/api/vacancies")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Frontend Developer",
        company: "Acme",
        status: "interview",
        notes: "Smoke test vacancy",
      });
    expect(createRes.status).toBe(201);

    const listRes = await request(app)
      .get("/api/vacancies")
      .set("Authorization", `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body.items)).toBe(true);
    expect(listRes.body.items.length).toBeGreaterThan(0);

    const statsRes = await request(app).get("/api/stats").set("Authorization", `Bearer ${token}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.total).toBeGreaterThan(0);
    expect(Array.isArray(statsRes.body.byStatus)).toBe(true);
  });

  it("import by link and export csv work", async () => {
    const email = `import-${Date.now()}@test.local`;
    const password = "password123";

    await request(app).post("/api/auth/register").send({ email, password });
    const loginRes = await request(app).post("/api/auth/login").send({ email, password });
    const token = loginRes.body.token as string;

    const importRes = await request(app)
      .post("/api/vacancies/import")
      .set("Authorization", `Bearer ${token}`)
      .send({
        jobUrl: "https://hh.ru/vacancy/123456",
        status: "test",
        titleFallback: "Imported QA",
        companyFallback: "HH",
      });

    expect(importRes.status).toBe(201);
    expect(importRes.body.item.status).toBe("test");
    expect(importRes.body.item.jobUrl).toContain("hh.ru");

    const exportRes = await request(app)
      .get("/api/vacancies/export.csv")
      .set("Authorization", `Bearer ${token}`);

    expect(exportRes.status).toBe(200);
    expect(exportRes.headers["content-type"]).toContain("text/csv");
    expect(exportRes.text).toContain("title,company");
    expect(exportRes.text).toContain("Imported QA");
  });
});
