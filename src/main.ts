import "dotenv/config";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { AppModule } from "./app.module";
import {
  createLogbookClient,
  LogbookNestLogger,
  type LogbookClient,
} from "./common/logbook-logger";

async function bootstrap(): Promise<void> {
  let client: LogbookClient;
  try {
    client = await createLogbookClient("api");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Unable to initialize Logbook logging: ${message}\n`);
    process.exitCode = 1;
    return;
  }

  const logger = new LogbookNestLogger(client);
  try {
    const app = await NestFactory.create(AppModule, { logger });
    app.useLogger(logger);
    app.use(helmet());
    app.enableCors({
      origin:
        process.env.FRONTEND_ORIGIN?.split(",") ?? ["http://localhost:5173"],
      credentials: true,
    });
    app.setGlobalPrefix(process.env.API_PREFIX ?? "api/v1");
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.use(
      (request: Request, response: Response, next: NextFunction): void => {
        const startedAt = Date.now();
        response.once("finish", () => {
          const route = request.route?.path
            ? `${request.baseUrl}${String(request.route.path)}`
            : "unmatched";
          logger.request(
            request.method,
            route,
            response.statusCode,
            Date.now() - startedAt,
          );
        });
        next();
      },
    );
    app.enableShutdownHooks();
    app.getHttpServer().once("close", () => {
      void client.close();
    });
    // Use the environment override when provided; otherwise expose the API on port 3089.
    const port = Number(process.env.PORT ?? 3089);
    await app.listen(port);
    logger.log(`EstateConnect API listening on port ${port}`, "Bootstrap");
  } catch (error) {
    logger.fatal("Backend startup failed", error);
    await client.close();
    process.exitCode = 1;
  }
}
void bootstrap();
