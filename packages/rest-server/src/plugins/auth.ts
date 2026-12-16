import { createHash, timingSafeEqual } from "node:crypto";
import type { preHandlerHookHandler } from "fastify";
import type { AppConfig } from "../config/env.js";
import { HttpError } from "../errors/http-error.js";

function secretsMatch(candidate: string, expected: string): boolean {
  const candidateDigest = createHash("sha256").update(candidate, "utf8").digest();
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(candidateDigest, expectedDigest);
}

export function createApiKeyGuard(config: AppConfig): preHandlerHookHandler {
  return async (request) => {
    if (!config.apiKeyEnabled) return;
    const suppliedKey = request.headers["x-api-key"];
    if (
      typeof suppliedKey !== "string" ||
      suppliedKey.length > 1024 ||
      !secretsMatch(suppliedKey, config.apiKey)
    ) {
      throw new HttpError(401, "UNAUTHORIZED", "A valid X-API-Key header is required.");
    }
  };
}
