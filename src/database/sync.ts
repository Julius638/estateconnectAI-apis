import { Sequelize } from "sequelize-typescript";
import { createLogbookClient } from "../common/logbook-logger";
import { createSequelizeOptions } from "./sequelize.options";

async function syncDatabase(): Promise<void> {
  const logger = await createLogbookClient("database-sync");
  let sequelize: Sequelize | undefined;
  try {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required to sync the database");
    }

    sequelize = new Sequelize(createSequelizeOptions(databaseUrl));
    await sequelize.authenticate();
    await sequelize.sync();
    logger.info("Database tables are synchronized.");
  } catch (error) {
    logger.error("Database synchronization failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    process.exitCode = 1;
  } finally {
    await sequelize?.close();
    await logger.close();
  }
}

void syncDatabase().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Unable to initialize database sync logging: ${message}\n`);
  process.exitCode = 1;
});
