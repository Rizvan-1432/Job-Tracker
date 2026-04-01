# Job Tracker

Job Tracker is a fullstack pet project for managing job applications with a Kanban board and analytics.

## Stack

- Frontend: React + TypeScript + Vite
- Backend: Node.js + Express + TypeScript
- Database: SQLite + Prisma
- Auth: JWT
- Tests: Vitest + Supertest (backend), Playwright (frontend e2e)

## Features

- Register/login with JWT auth
- Vacancy CRUD
- Kanban by statuses (`applied`, `test`, `interview`, `offer`, `rejected`)
- Drag-and-drop status updates
- Search and status filter
- Analytics endpoint and dashboard cards
- Import vacancy by link
- Export vacancies to CSV

## Run locally

### 1) Backend

```bash
cd backend
npm install
npm run prisma:generate
npm run prisma:migrate -- --name init
npm run dev
```

Backend runs on `http://localhost:4000`.

### 2) Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:5173`.

## Tests

### Backend smoke tests

```bash
cd backend
npm test
```

### Frontend e2e tests

```bash
cd frontend
npm run test:e2e
```

If browsers are not installed yet:

```bash
cd frontend
npx playwright install chromium
```
