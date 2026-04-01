"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const express_1 = __importDefault(require("express"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const zod_1 = require("zod");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const client_1 = require("@prisma/client");
const adapter_better_sqlite3_1 = require("@prisma/adapter-better-sqlite3");
dotenv_1.default.config();
const app = (0, express_1.default)();
const port = Number(process.env.PORT ?? 4000);
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set in environment variables.");
}
const sqliteUrl = databaseUrl.startsWith("file:") ? databaseUrl.replace(/^file:/, "") : databaseUrl;
const adapter = new adapter_better_sqlite3_1.PrismaBetterSqlite3({ url: sqliteUrl });
const prisma = new client_1.PrismaClient({ adapter });
const jwtSecret = process.env.JWT_SECRET ?? "dev-secret-change-me";
const vacancyStatuses = ["applied", "test", "interview", "offer", "rejected"];
app.use((0, cors_1.default)());
app.use(express_1.default.json());
const authSchema = zod_1.z.object({
    email: zod_1.z.string().email().trim().toLowerCase(),
    password: zod_1.z.string().min(8, "Password must be at least 8 characters"),
});
const jobUrlSchema = zod_1.z.preprocess((value) => {
    if (typeof value !== "string") {
        return value;
    }
    const normalized = value.trim();
    if (!normalized) {
        return undefined;
    }
    if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
        return normalized;
    }
    return `https://${normalized}`;
}, zod_1.z.string().url().optional());
const vacancyCreateSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(1),
    company: zod_1.z.string().trim().min(1),
    status: zod_1.z.string().trim().min(1).optional(),
    description: zod_1.z.string().trim().optional(),
    notes: zod_1.z.string().trim().optional(),
    jobUrl: jobUrlSchema,
});
const vacancyUpdateSchema = vacancyCreateSchema.partial();
const vacancyImportSchema = zod_1.z.object({
    jobUrl: jobUrlSchema,
    status: zod_1.z.string().trim().min(1).optional(),
    titleFallback: zod_1.z.string().trim().optional(),
    companyFallback: zod_1.z.string().trim().optional(),
});
const getSingleParam = (value) => Array.isArray(value) ? value[0] : value;
const csvEscape = (value) => {
    if (value === null || value === undefined) {
        return "";
    }
    return `"${String(value).replace(/"/g, '""')}"`;
};
const requireAuth = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Unauthorized" });
    }
    const token = authHeader.slice("Bearer ".length).trim();
    try {
        const payload = jsonwebtoken_1.default.verify(token, jwtSecret);
        req.userId = payload.sub;
        return next();
    }
    catch {
        return res.status(401).json({ message: "Invalid or expired token" });
    }
};
app.get("/api/health", (_req, res) => {
    res.json({
        status: "ok",
        service: "job-tracker-api",
        timestamp: new Date().toISOString(),
    });
});
app.get("/", (_req, res) => {
    res.json({
        message: "Job Tracker API is running",
        health: "/api/health",
    });
});
app.post("/api/auth/register", async (req, res) => {
    const parsed = authSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.issues });
    }
    const { email, password } = parsed.data;
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
        return res.status(409).json({ message: "Email is already in use" });
    }
    const passwordHash = await bcryptjs_1.default.hash(password, 10);
    const user = await prisma.user.create({
        data: { email, passwordHash },
        select: { id: true, email: true, createdAt: true },
    });
    return res.status(201).json({ user });
});
app.post("/api/auth/login", async (req, res) => {
    const parsed = authSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.issues });
    }
    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
    }
    const isPasswordValid = await bcryptjs_1.default.compare(password, user.passwordHash);
    if (!isPasswordValid) {
        return res.status(401).json({ message: "Invalid credentials" });
    }
    const accessToken = jsonwebtoken_1.default.sign({ sub: user.id, email: user.email }, jwtSecret, { expiresIn: "1h" });
    return res.json({
        token: accessToken,
        user: {
            id: user.id,
            email: user.email,
        },
    });
});
app.get("/api/vacancies", requireAuth, async (req, res) => {
    const userId = req.userId;
    const vacancies = await prisma.vacancy.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
    });
    return res.json({ items: vacancies });
});
app.get("/api/stats", requireAuth, async (req, res) => {
    const userId = req.userId;
    const vacancies = await prisma.vacancy.findMany({
        where: { userId },
        select: { status: true, createdAt: true },
    });
    const byStatus = vacancyStatuses.map((status) => {
        const count = vacancies.filter((item) => item.status === status).length;
        const percent = vacancies.length === 0 ? 0 : Math.round((count / vacancies.length) * 100);
        return { status, count, percent };
    });
    const reachedInterview = vacancies.filter((item) => item.status === "interview" || item.status === "offer");
    const averageDaysToInterview = reachedInterview.length === 0
        ? null
        : Math.round(reachedInterview.reduce((sum, item) => {
            const diffDays = (Date.now() - item.createdAt.getTime()) / (1000 * 60 * 60 * 24);
            return sum + diffDays;
        }, 0) / reachedInterview.length);
    return res.json({
        total: vacancies.length,
        byStatus,
        averageDaysToInterview,
    });
});
app.get("/api/vacancies/export.csv", requireAuth, async (req, res) => {
    const userId = req.userId;
    const vacancies = await prisma.vacancy.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
    });
    const header = ["id", "title", "company", "status", "jobUrl", "notes", "createdAt", "updatedAt"];
    const rows = vacancies.map((item) => [
        csvEscape(item.id),
        csvEscape(item.title),
        csvEscape(item.company),
        csvEscape(item.status),
        csvEscape(item.jobUrl),
        csvEscape(item.notes),
        csvEscape(item.createdAt.toISOString()),
        csvEscape(item.updatedAt.toISOString()),
    ].join(","));
    const csv = [header.join(","), ...rows].join("\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="vacancies.csv"');
    return res.status(200).send(csv);
});
app.post("/api/vacancies/import", requireAuth, async (req, res) => {
    const parsed = vacancyImportSchema.safeParse(req.body);
    if (!parsed.success || !parsed.data.jobUrl) {
        return res.status(400).json({ message: "Valid jobUrl is required" });
    }
    const userId = req.userId;
    const jobUrl = parsed.data.jobUrl;
    const status = parsed.data.status || "applied";
    let title = parsed.data.titleFallback || "Imported vacancy";
    let company = parsed.data.companyFallback || "Unknown company";
    let notes = "Imported by link";
    try {
        const response = await fetch(jobUrl, {
            headers: {
                "User-Agent": "Mozilla/5.0 JobTrackerBot/1.0",
            },
        });
        if (response.ok) {
            const html = await response.text();
            const titleMatch = html.match(/<title[^>]*>(.*?)<\/title>/i);
            const ogTitleMatch = html.match(/property=["']og:title["'][^>]*content=["'](.*?)["']/i);
            const host = new URL(jobUrl).hostname.replace(/^www\./, "");
            title = (ogTitleMatch?.[1] || titleMatch?.[1] || title).trim();
            company = parsed.data.companyFallback || host;
            notes = "Imported from job link";
        }
    }
    catch {
        // Fallback values are used if remote parsing fails.
    }
    const item = await prisma.vacancy.create({
        data: {
            userId,
            title,
            company,
            status,
            jobUrl,
            notes,
        },
    });
    return res.status(201).json({ item });
});
app.post("/api/vacancies", requireAuth, async (req, res) => {
    const parsed = vacancyCreateSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.issues });
    }
    const userId = req.userId;
    const createData = {
        title: parsed.data.title,
        company: parsed.data.company,
        userId,
    };
    if (parsed.data.status !== undefined)
        createData.status = parsed.data.status;
    if (parsed.data.description !== undefined)
        createData.description = parsed.data.description;
    if (parsed.data.notes !== undefined)
        createData.notes = parsed.data.notes;
    if (parsed.data.jobUrl !== undefined)
        createData.jobUrl = parsed.data.jobUrl;
    const vacancy = await prisma.vacancy.create({
        data: createData,
    });
    return res.status(201).json({ item: vacancy });
});
app.patch("/api/vacancies/:id", requireAuth, async (req, res) => {
    const parsed = vacancyUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ message: "Invalid input", errors: parsed.error.issues });
    }
    const userId = req.userId;
    const id = getSingleParam(req.params.id);
    if (!id) {
        return res.status(400).json({ message: "Vacancy id is required" });
    }
    const updateData = {};
    if (parsed.data.title !== undefined)
        updateData.title = parsed.data.title;
    if (parsed.data.company !== undefined)
        updateData.company = parsed.data.company;
    if (parsed.data.status !== undefined)
        updateData.status = parsed.data.status;
    if (parsed.data.description !== undefined)
        updateData.description = parsed.data.description;
    if (parsed.data.notes !== undefined)
        updateData.notes = parsed.data.notes;
    if (parsed.data.jobUrl !== undefined)
        updateData.jobUrl = parsed.data.jobUrl;
    const existing = await prisma.vacancy.findFirst({ where: { id, userId } });
    if (!existing) {
        return res.status(404).json({ message: "Vacancy not found" });
    }
    const updated = await prisma.vacancy.update({
        where: { id },
        data: updateData,
    });
    return res.json({ item: updated });
});
app.delete("/api/vacancies/:id", requireAuth, async (req, res) => {
    const userId = req.userId;
    const id = getSingleParam(req.params.id);
    if (!id) {
        return res.status(400).json({ message: "Vacancy id is required" });
    }
    const existing = await prisma.vacancy.findFirst({ where: { id, userId } });
    if (!existing) {
        return res.status(404).json({ message: "Vacancy not found" });
    }
    await prisma.vacancy.delete({ where: { id } });
    return res.status(204).send();
});
if (process.env.NODE_ENV !== "test") {
    app.listen(port, () => {
        // Startup log for local development.
        console.log(`Job Tracker API is running on http://localhost:${port}`);
    });
}
exports.default = app;
//# sourceMappingURL=index.js.map