import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule, JwtSignOptions } from "@nestjs/jwt";
import { DatabaseModule } from "./database/database.module";
import { AuthController } from "./controllers/auth.controller";
import { CompaniesController } from "./controllers/companies.controller";
import { PropertiesController } from "./controllers/properties.controller";
import { LeadsController } from "./controllers/leads.controller";
import { AiController } from "./controllers/ai.controller";
import { PublicAiController } from "./controllers/public-ai.controller";
import { PublicPropertiesController } from "./controllers/public-properties.controller";
import { CustomerAuthController } from "./controllers/customer-auth.controller";
import { CustomersController } from "./controllers/customers.controller";
import { AuthService } from "./services/auth.service";
import { CompaniesService } from "./services/companies.service";
import { PropertiesService } from "./services/properties.service";
import { LeadsService } from "./services/leads.service";
import { AiService } from "./services/ai.service";
import { JwtAuthGuard } from "./common/jwt-auth.guard";
import { CustomerAuthGuard } from "./common/customer-auth.guard";
import { NuanceLabsService } from "./integrations/nuancelabs/nuancelabs.service";
import { PublicAiService } from "./services/public-ai.service";
import { PublicPropertiesService } from "./services/public-properties.service";
import { CustomerAuthService } from "./services/customer-auth.service";
import { CustomersService } from "./services/customers.service";
import { ConversationsController } from "./controllers/conversations.controller";
import { ConversationsService } from "./services/conversations.service";
import { AppointmentsController } from "./controllers/appointments.controller";
import { AppointmentsService } from "./services/appointments.service";
import { OpenAiService } from "./integrations/openai/openai.service";
import { TeamController } from "./controllers/team.controller";
import { TeamService } from "./services/team.service";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("JWT_SECRET"),
        signOptions: {
          expiresIn:
            config.get<JwtSignOptions["expiresIn"]>("JWT_EXPIRES_IN") ?? "1d",
        },
      }),
    }),
    DatabaseModule,
  ],
  controllers: [
    AuthController,
    CompaniesController,
    PropertiesController,
    LeadsController,
    ConversationsController,
    AppointmentsController,
    AiController,
    PublicAiController,
    PublicPropertiesController,
    CustomerAuthController,
    CustomersController,
    TeamController,
  ],
  providers: [
    AuthService,
    CompaniesService,
    PropertiesService,
    LeadsService,
    ConversationsService,
    AppointmentsService,
    AiService,
    PublicAiService,
    PublicPropertiesService,
    CustomerAuthService,
    CustomersService,
    OpenAiService,
    TeamService,
    JwtAuthGuard,
    CustomerAuthGuard,
    NuanceLabsService,
  ],
})
export class AppModule {}
