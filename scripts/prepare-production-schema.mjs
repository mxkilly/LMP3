import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const prismaDirectory = path.join(process.cwd(), "prisma");
const sourcePath = path.join(prismaDirectory, "schema.prisma");
const outputPath = path.join(prismaDirectory, "schema.production.prisma");
const sqliteProvider = /provider\s*=\s*"sqlite"/g;

const source = await readFile(sourcePath, "utf8");
const matches = source.match(sqliteProvider);

if (matches?.length !== 1) {
  throw new Error(
    `Expected exactly one SQLite datasource provider in ${sourcePath}; found ${matches?.length ?? 0}.`
  );
}

const productionSchema = source.replace(sqliteProvider, 'provider = "postgresql"');

await mkdir(prismaDirectory, { recursive: true });
await writeFile(outputPath, productionSchema, "utf8");

console.log(`Generated PostgreSQL Prisma schema at ${outputPath}`);
