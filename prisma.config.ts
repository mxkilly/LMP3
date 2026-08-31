import "dotenv/config";
import { defineConfig } from "prisma/config";

const databaseUrl = process.env.DATABASE_URL?.trim() || "file:./prisma/dev.db";
const directDatabaseUrl = process.env.DIRECT_DATABASE_URL?.trim();

export default defineConfig({
  engine: "classic",
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.js",
  },
  datasource: {
    url: databaseUrl,
    ...(directDatabaseUrl ? { directUrl: directDatabaseUrl } : {}),
  },
});
