import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SequelizeModule } from "@nestjs/sequelize";
import { createSequelizeOptions } from "./sequelize.options";

@Global()
@Module({
  imports: [
    SequelizeModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...createSequelizeOptions(config.getOrThrow<string>("DATABASE_URL")),
        synchronize: false,
      }),
    }),
  ],
  exports: [SequelizeModule],
})
export class DatabaseModule {}
