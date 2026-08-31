import { validateDatabaseConnectionEnvironment } from "./database-connection-env.mjs";

const errors = validateDatabaseConnectionEnvironment(process.env);

if (errors.length) {
  console.error("\nDatabase connection validation failed:\n");
  errors.forEach((error) => console.error(`- ${error}`));
  console.error("\nConfigure both server-only database URLs before running Prisma migrations.\n");
  process.exit(1);
}

console.log("Database connection validation passed: runtime is pooled and Prisma migrations use the direct URL.");
