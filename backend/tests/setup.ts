import { execSync } from "node:child_process";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret";
process.env.DATABASE_URL = "file:./test.db";

execSync("npx prisma db push --config prisma.config.ts", {
  cwd: process.cwd(),
  stdio: "pipe",
  env: {
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL,
  },
});
