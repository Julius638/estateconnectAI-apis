import type { LoggerService } from "@nestjs/common";

type LogbookLevel = "debug" | "info" | "warn" | "error" | "fatal";

export interface LogbookClient {
  debug(message: string, context?: Record<string, unknown>): void;
  info(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
  fatal(message: string, context?: Record<string, unknown>): void;
  flush(): Promise<void>;
  close(): Promise<void>;
}

interface LogbookModule {
  createLogger(options: {
    url: string;
    key: string;
    context: Record<string, unknown>;
    flushMs: number;
    maxQueue: number;
  }): LogbookClient;
}

/** Loads the ESM-only client from this CommonJS-compiled Nest application. */
export async function createLogbookClient(
  service: string,
): Promise<LogbookClient> {
  const url = process.env.LOGBOOK_URL?.trim();
  const key = process.env.LOGBOOK_SECRET_KEY?.trim();
  if (!url || !key) {
    throw new Error(
      "LOGBOOK_URL and LOGBOOK_SECRET_KEY are required to start or run backend tasks.",
    );
  }
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("LOGBOOK_URL must be a valid HTTP or HTTPS URL.");
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("LOGBOOK_URL must use HTTP or HTTPS.");
  }

  const loadEsm = new Function(
    "specifier",
    "return import(specifier)",
  ) as (specifier: string) => Promise<LogbookModule>;
  const { createLogger } = await loadEsm("logbook-client");
  return createLogger({
    url,
    key,
    context: {
      application: "EstateConnect AI",
      service,
      environment: process.env.NODE_ENV ?? "development",
    },
    flushMs: 1000,
    maxQueue: 5000,
  });
}

/** Adapts Nest framework and application logs to the configured Logbook client. */
export class LogbookNestLogger implements LoggerService {
  constructor(private readonly client: LogbookClient) {}

  log(message: unknown, ...optionalParams: unknown[]): void {
    this.write("info", message, optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]): void {
    this.write("error", message, optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]): void {
    this.write("warn", message, optionalParams);
  }

  debug(message: unknown, ...optionalParams: unknown[]): void {
    this.write("debug", message, optionalParams);
  }

  verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.write("debug", message, optionalParams);
  }

  fatal(message: unknown, ...optionalParams: unknown[]): void {
    this.write("fatal", message, optionalParams);
  }

  /** Records requests without query strings, headers, IP addresses, or bodies. */
  request(
    method: string,
    route: string,
    statusCode: number,
    durationMs: number,
  ): void {
    const level: LogbookLevel =
      statusCode >= 500 ? "error" : statusCode >= 400 ? "warn" : "info";
    this.client[level]("HTTP request completed", {
      event: "http.request",
      method,
      route,
      statusCode,
      durationMs,
    });
  }

  private write(
    level: LogbookLevel,
    message: unknown,
    optionalParams: unknown[],
  ): void {
    const details: Record<string, unknown> = {};
    if (message instanceof Error) {
      details.errorName = message.name;
      details.stack = message.stack;
    }
    const strings = optionalParams.filter(
      (value): value is string => typeof value === "string",
    );
    const stack = strings.find((value) => value.includes("\n"));
    const context = [...strings].reverse().find((value) => value !== stack);
    if (stack) details.stack = stack;
    if (context) details.nestContext = context;
    const errors = optionalParams.filter(
      (value): value is Error => value instanceof Error,
    );
    if (errors.length > 0) {
      details.errors = errors.map((error) => ({
        name: error.name,
        message: error.message,
        stack: error.stack,
      }));
    }
    const otherDetails = optionalParams.filter(
      (value) =>
        typeof value !== "string" &&
        value !== undefined &&
        !(value instanceof Error),
    );
    if (otherDetails.length > 0) details.details = otherDetails;
    this.client[level](this.messageText(message), details);
  }

  private messageText(message: unknown): string {
    if (message instanceof Error) return message.message;
    if (typeof message === "string") return message;
    try {
      return JSON.stringify(message) ?? String(message);
    } catch {
      return String(message);
    }
  }
}
