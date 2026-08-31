import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const prismaDirectory = path.join(process.cwd(), "prisma");
const sourcePath = path.join(prismaDirectory, "schema.prisma");
const outputPath = path.join(prismaDirectory, "schema.production.prisma");
const sqliteProvider = /provider\s*=\s*"sqlite"/g;
const runtimeDatabaseUrl = /^[ \t]*url[ \t]*=[ \t]*env\("DATABASE_URL"\)[ \t]*$/gm;
const directDatabaseUrl = /^[ \t]*directUrl[ \t]*=/gm;

const source = await readFile(sourcePath, "utf8");
const providerMatches = source.match(sqliteProvider);
const runtimeUrlMatches = source.match(runtimeDatabaseUrl);
const directUrlMatches = source.match(directDatabaseUrl);

if (providerMatches?.length !== 1) {
  throw new Error(
    `Expected exactly one SQLite datasource provider in ${sourcePath}; found ${providerMatches?.length ?? 0}.`
  );
}
if (runtimeUrlMatches?.length !== 1) {
  throw new Error(
    `Expected exactly one DATABASE_URL datasource in ${sourcePath}; found ${runtimeUrlMatches?.length ?? 0}.`
  );
}
if (directUrlMatches?.length) {
  throw new Error(
    `Expected the SQLite source schema to omit directUrl; found ${directUrlMatches.length}. Production generation owns that field.`
  );
}

const productionSchema = source
  .replace(sqliteProvider, 'provider = "postgresql"')
  .replace(runtimeDatabaseUrl, (line) => `${line}\n  directUrl = env("DIRECT_DATABASE_URL")`);

await mkdir(prismaDirectory, { recursive: true });
await writeFile(outputPath, productionSchema, "utf8");

console.log(`Generated PostgreSQL Prisma schema at ${outputPath}`);
