import { z } from "zod/v4";
import { isIP } from "node:net";

const booleanFromEnv = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const trustedProxiesFromEnv = z
  .string()
  .max(2048)
  .default("")
  .transform((value, context) => {
    const trimmed = value.trim();
    if (trimmed === "") return [];

    const proxies = value.split(",").map((proxy) => proxy.trim());
    if (proxies.length > 32) {
      context.addIssue({
        code: "custom",
        message: "must contain no more than 32 IP or CIDR entries",
      });
      return [];
    }

    const validProxies: string[] = [];
    for (const [index, proxy] of proxies.entries()) {
      const [address, prefix, ...extra] = proxy.split("/");
      const ipVersion = address ? isIP(address) : 0;
      const prefixNumber = prefix === undefined ? undefined : Number(prefix);
      const maxPrefix = ipVersion === 4 ? 32 : ipVersion === 6 ? 128 : 0;
      const validAddress = typeof address === "string" && ipVersion !== 0 && !address.includes("%");
      const validPrefix =
        prefix === undefined ||
        (extra.length === 0 &&
          /^\d+$/.test(prefix) &&
          prefixNumber !== undefined &&
          prefixNumber >= 1 &&
          prefixNumber <= maxPrefix);

      if (!validAddress || !validPrefix) {
        context.addIssue({
          code: "custom",
          path: [index],
          message: "must contain explicit IP addresses or CIDR ranges; /0 ranges are not allowed",
        });
        continue;
      }

      validProxies.push(proxy);
    }

    return [...new Set(validProxies)];
  });

function integerFromEnv(fallback: number, minimum: number, maximum: number) {
  return z
    .string()
    .regex(/^\d+$/, "must be an integer")
    .default(String(fallback))
    .transform(Number)
    .pipe(z.number().int().min(minimum).max(maximum));
}

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    HOST: z.string().trim().min(1).max(255).default("127.0.0.1"),
    PORT: integerFromEnv(3000, 1, 65535),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    API_KEY_ENABLED: booleanFromEnv,
    API_KEY: z.string().default(""),
    RATE_LIMIT_MAX: integerFromEnv(30, 1, 10000),
    RATE_LIMIT_WINDOW_MS: integerFromEnv(60000, 1000, 3600000),
    PROVIDER: z.enum(["mock"]).default("mock"),
    PROVIDER_TIMEOUT_MS: integerFromEnv(10000, 100, 30000),
    CORS_ENABLED: booleanFromEnv,
    CORS_ORIGIN: z.string().default(""),
    TRUST_PROXY: trustedProxiesFromEnv,
  })
  .superRefine((environment, context) => {
    if (environment.API_KEY_ENABLED && environment.API_KEY.trim().length < 32) {
      context.addIssue({
        code: "custom",
        path: ["API_KEY"],
        message: "must contain at least 32 characters when API_KEY_ENABLED=true",
      });
    }

    const origins = environment.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);
    if (environment.CORS_ENABLED && origins.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["CORS_ORIGIN"],
        message: "must contain one or more explicit origins when CORS_ENABLED=true",
      });
    }

    for (const origin of origins) {
      try {
        const parsed = new URL(origin);
        if (
          (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
          parsed.origin !== origin ||
          parsed.username !== "" ||
          parsed.password !== ""
        ) {
          throw new Error("unsupported protocol");
        }
      } catch {
        context.addIssue({
          code: "custom",
          path: ["CORS_ORIGIN"],
          message: "must contain valid http(s) origins separated by commas",
        });
        break;
      }
    }
  });

export type AppConfig = {
  readonly nodeEnv: "development" | "test" | "production";
  readonly host: string;
  readonly port: number;
  readonly logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  readonly apiKeyEnabled: boolean;
  readonly apiKey: string;
  readonly rateLimitMax: number;
  readonly rateLimitWindowMs: number;
  readonly provider: "mock";
  readonly providerTimeoutMs: number;
  readonly corsEnabled: boolean;
  readonly corsOrigins: readonly string[];
  readonly trustedProxies: readonly string[];
};

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigurationError";
  }
}

export function loadConfig(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): AppConfig {
  const parsed = environmentSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(
      (issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`,
    );
    throw new ConfigurationError(`Invalid environment configuration: ${issues.join("; ")}`);
  }

  return {
    nodeEnv: parsed.data.NODE_ENV,
    host: parsed.data.HOST,
    port: parsed.data.PORT,
    logLevel: parsed.data.LOG_LEVEL,
    apiKeyEnabled: parsed.data.API_KEY_ENABLED,
    apiKey: parsed.data.API_KEY,
    rateLimitMax: parsed.data.RATE_LIMIT_MAX,
    rateLimitWindowMs: parsed.data.RATE_LIMIT_WINDOW_MS,
    provider: parsed.data.PROVIDER,
    providerTimeoutMs: parsed.data.PROVIDER_TIMEOUT_MS,
    corsEnabled: parsed.data.CORS_ENABLED,
    corsOrigins: parsed.data.CORS_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    trustedProxies: parsed.data.TRUST_PROXY,
  };
}
