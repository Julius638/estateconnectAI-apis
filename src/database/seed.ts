import { createSequelizeOptions } from "./sequelize.options";
import {
  AiSettings,
  Company,
  CompanyMember,
  CompanyStatus,
  MemberRole,
  MemberStatus,
  User,
} from "./models";
import { Sequelize } from "sequelize-typescript";
import * as bcrypt from "bcryptjs";
import { createLogbookClient } from "../common/logbook-logger";

async function main(): Promise<void> {
  const logger = await createLogbookClient("database-seed");
  let sequelize: Sequelize | undefined;
  try {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required to seed the database");
    }

    sequelize = new Sequelize(createSequelizeOptions(databaseUrl));
    await sequelize.authenticate();

    const email = "owner@example.com";
    const passwordHash = await bcrypt.hash("ChangeMe123!", 12);
    const [user] = await User.findOrCreate({
      where: { email },
      defaults: { name: "Demo Owner", email, passwordHash },
    });
    const [company] = await Company.findOrCreate({
      where: { slug: "greenhouse-realty-demo" },
      defaults: {
        name: "GreenHouse Realty Demo",
        slug: "greenhouse-realty-demo",
        city: "Calabar",
        state: "Cross River",
        status: CompanyStatus.ACTIVE,
      },
    });
    await CompanyMember.findOrCreate({
      where: { companyId: company.id, userId: user.id },
      defaults: {
        companyId: company.id,
        userId: user.id,
        role: MemberRole.OWNER,
        status: MemberStatus.ACTIVE,
      },
    });
    await AiSettings.findOrCreate({
      where: { companyId: company.id },
      defaults: { companyId: company.id },
    });
    logger.info("Seeded demo workspace.");
  } catch (error) {
    logger.error("Database seeding failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    process.exitCode = 1;
  } finally {
    await sequelize?.close();
    await logger.close();
  }
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Unable to initialize database seed logging: ${message}\n`);
  process.exitCode = 1;
});
