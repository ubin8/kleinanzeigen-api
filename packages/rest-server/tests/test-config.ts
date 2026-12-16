import type { AppConfig } from "../src/config/env.js";

const defaults: AppConfig = {
  nodeEnv: "test",
  host: "127.0.0.1",
  port: 3000,
  logLevel: "silent",
  apiKeyEnabled: false,
  apiKey: "",
  rateLimitMax: 30,
  rateLimitWindowMs: 60000,
  provider: "mock",
  providerTimeoutMs: 10000,
  corsEnabled: false,
  corsOrigins: [],
  trustedProxies: [],
};

export function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return { ...defaults, ...overrides };
}
