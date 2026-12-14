import { SequelizeOptions } from "sequelize-typescript";
import { databaseModels } from "./models";

export function createSequelizeOptions(databaseUrl: string): SequelizeOptions {
  const url = new URL(databaseUrl);
  if (url.protocol !== "mysql:") {
    throw new Error(`Unsupported database protocol: ${url.protocol}`);
  }

  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
  if (!database) {
    throw new Error("DATABASE_URL must include a database name");
  }

  return {
    dialect: "mysql",
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    database,
    username: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    models: databaseModels,
    logging: false,
  };
}
