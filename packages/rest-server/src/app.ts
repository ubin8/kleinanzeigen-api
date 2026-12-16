import Fastify, { LogController, type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler
} from "@fastify/type-provider-zod";
import {
  ClientConfigurationError,
  KleinanzeigenClient,
  MockProvider,
  ProviderError,
  ProviderTimeoutError,
  ProviderUnavailableError,
  UnsupportedFilterError,
  ValidationError
} from "kleinanzeigen-api";
import type { ListingProvider } from "kleinanzeigen-api";
import type { AppConfig } from "./config/env.js";
import { loadConfig } from "./config/env.js";
import { HttpError } from "./errors/http-error.js";
import type { ApiErrorCode, FieldError } from "./schemas/http.schema.js";
import healthRoute from "./routes/health.js";
import listingsRoutes from "./routes/listings.js";

export interface AppOptions {
  readonly config?: AppConfig;
  readonly provider?: ListingProvider;
  readonly client?: KleinanzeigenClient;
}

function safeFieldErrors(error: { readonly validation?: readonly unknown[] }): FieldError[] {
  if (!error.validation) return [];
  return error.validation.map((issue) => {
    if (typeof issue !== "object" || issue === null) {
      return { field: "request", message: "Invalid value." };
    }
    if (!("path" in issue) && !("message" in issue)) {
      return { field: "request", message: "Invalid value." };
    }
    const path = "path" in issue && Array.isArray(issue.path)
      ? issue.path.map(String).join(".")
      : "request";
    return {
      field: path || "request",
      message: "message" in issue && typeof issue.message === "string"
        ? issue.message
        : "Invalid value."
    };
  });
}

function errorBody(code: ApiErrorCode, message: string, details?: readonly FieldError[]) {
  return {
    success: false as const,
    error: {
      code,
      message,
      ...(details && details.length > 0 ? { details } : {})
    }
  };
}

function toHttpError(error: unknown): HttpError | undefined {
  if (error instanceof UnsupportedFilterError) {
    return new HttpError(400, "FILTER_NOT_SUPPORTED", error.message, error.issues);
  }
  if (error instanceof ValidationError) {
    return new HttpError(400, "VALIDATION_ERROR", error.message, error.issues);
  }
  if (error instanceof ProviderTimeoutError) {
    return new HttpError(504, "PROVIDER_TIMEOUT", "The listing provider did not respond in time.");
  }
  if (error instanceof ProviderUnavailableError) {
    return new HttpError(503, "PROVIDER_UNAVAILABLE", "The listing provider is temporarily unavailable.");
  }
  if (error instanceof ProviderError) {
    return new HttpError(502, "PROVIDER_ERROR", "The listing provider could not complete the request.");
  }
  if (error instanceof ClientConfigurationError) {
    return new HttpError(500, "INTERNAL_SERVER_ERROR", "An unexpected error occurred.");
  }
  return undefined;
}

export async function buildApp(options: AppOptions = {}): Promise<FastifyInstance> {
  const config = options.config ?? loadConfig();
  if (options.client && options.provider) {
    throw new Error("Provide either client or provider, not both.");
  }
  const client =
    options.client ??
    new KleinanzeigenClient({
      provider: options.provider ?? new MockProvider(),
      timeout: config.providerTimeoutMs
    });

  const app = Fastify({
    logger:
      config.nodeEnv === "test"
        ? false
        : {
            level: config.logLevel,
            redact: {
              paths: [
                "req.headers.x-api-key",
                "req.headers.authorization",
                "request.headers.x-api-key",
                "request.headers.authorization"
              ],
              censor: "[REDACTED]"
            }
          },
    logController: new LogController({ disableRequestLogging: true }),
    trustProxy: config.trustedProxies.length > 0 ? [...config.trustedProxies] : false,
    bodyLimit: 1024 * 1024,
    requestTimeout: 30000,
    routerOptions: { maxParamLength: 128 }
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send(errorBody("ROUTE_NOT_FOUND", "The requested route was not found."))
  );

  app.setErrorHandler((error, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply
        .code(400)
        .send(errorBody("VALIDATION_ERROR", "Invalid request parameters.", safeFieldErrors(error)));
    }

    const mappedError = error instanceof HttpError ? error : toHttpError(error);
    if (mappedError) {
      if (mappedError.statusCode >= 500) {
        request.log.error(
          {
            code: mappedError.code,
            requestId: request.id,
            method: request.method,
            path: request.routeOptions.url ?? request.url.split("?")[0]
          },
          "Application request failed"
        );
      }
      return reply
        .code(mappedError.statusCode)
        .send(errorBody(mappedError.code, mappedError.message, mappedError.details));
    }

    request.log.error(
      {
        errorName: error instanceof Error ? error.name : "UnknownError",
        requestId: request.id,
        method: request.method,
        path: request.routeOptions.url ?? request.url.split("?")[0]
      },
      "Unhandled request error"
    );
    return reply
      .code(500)
      .send(errorBody("INTERNAL_SERVER_ERROR", "An unexpected error occurred."));
  });

  app.addHook("onResponse", async (request, reply) => {
    request.log.info(
      {
        requestId: request.id,
        method: request.method,
        path: request.routeOptions.url ?? request.url.split("?")[0],
        statusCode: reply.statusCode
      },
      "Request completed"
    );
  });

  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"]
      }
    }
  });

  if (config.corsEnabled) {
    await app.register(cors, {
      origin: [...config.corsOrigins],
      methods: ["GET", "HEAD", "OPTIONS"],
      allowedHeaders: ["Content-Type", "X-API-Key"],
      maxAge: 600
    });
  }

  await app.register(rateLimit, {
    max: config.rateLimitMax,
    timeWindow: config.rateLimitWindowMs,
    cache: 5000,
    keyGenerator: (request) => request.ip,
    errorResponseBuilder: (_request, context) =>
      new HttpError(
        context.statusCode,
        "RATE_LIMIT_EXCEEDED",
        "Too many requests. Please retry after the rate limit window."
      )
  });

  await app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: {
        title: "Kleinanzeigen REST API",
        version: "0.2.0",
        description:
          "An optional REST server over the Kleinanzeigen TypeScript client. The default provider returns deterministic synthetic data; no live marketplace integration is configured."
      },
      servers: [{ url: "/" }],
      tags: [
        { name: "Health", description: "Application health and provider mode." },
        { name: "Listings", description: "Search and retrieve normalized listings." }
      ],
      components: {
        securitySchemes: {
          ApiKeyAuth: {
            type: "apiKey",
            in: "header",
            name: "X-API-Key",
            description: "Send this header when API_KEY_ENABLED=true on the server."
          }
        }
      }
    },
    transform: jsonSchemaTransform
  });

  await app.register(swaggerUi, {
    routePrefix: "/docs",
    uiConfig: { docExpansion: "list", deepLinking: false }
  });

  app.get(
    "/openapi.json",
    {
      schema: {
        hide: true,
        description: "The generated OpenAPI 3.1 document."
      }
    },
    async () => app.swagger()
  );

  await app.register(healthRoute, { prefix: "/api/v1", provider: client.source });
  await app.register(listingsRoutes, { prefix: "/api/v1", client, config });

  await app.ready();
  return app;
}
