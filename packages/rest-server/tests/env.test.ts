import { describe, expect, it } from "vitest";
import { ConfigurationError, loadConfig } from "../src/config/env.js";

describe("loadConfig", () => {
  it("loads safe defaults and the mock provider", () => {
    expect(loadConfig({})).toMatchObject({
      nodeEnv: "development",
      host: "127.0.0.1",
      port: 3000,
      provider: "mock",
      corsEnabled: false,
      trustedProxies: [],
    });
  });

  it("parses explicit booleans and comma-separated CORS origins", () => {
    expect(
      loadConfig({
        CORS_ENABLED: "true",
        CORS_ORIGIN: "https://example.test, http://localhost:5173",
        TRUST_PROXY: "10.0.0.0/8, 192.0.2.7",
      }),
    ).toMatchObject({
      corsEnabled: true,
      corsOrigins: ["https://example.test", "http://localhost:5173"],
      trustedProxies: ["10.0.0.0/8", "192.0.2.7"],
    });
  });

  it("rejects unrestricted, malformed, and non-IP proxy trust values", () => {
    for (const value of [
      "true",
      "*",
      "proxy.internal",
      "0.0.0.0/0",
      "::/0",
      "192.0.2.1/33",
      "192.0.2.1/24/8",
    ]) {
      expect(() => loadConfig({ TRUST_PROXY: value })).toThrow(ConfigurationError);
    }
  });

  it("rejects malformed numbers and booleans", () => {
    expect(() => loadConfig({ PORT: "3e3" })).toThrow(ConfigurationError);
    expect(() => loadConfig({ API_KEY_ENABLED: "yes" })).toThrow(ConfigurationError);
  });

  it("requires a strong key when authentication is enabled", () => {
    expect(() => loadConfig({ API_KEY_ENABLED: "true", API_KEY: "short" })).toThrow(/API_KEY/);
  });

  it("rejects unsupported provider modes and incomplete CORS configuration", () => {
    expect(() => loadConfig({ PROVIDER: "live" })).toThrow(/PROVIDER/);
    expect(() => loadConfig({ CORS_ENABLED: "true" })).toThrow(/CORS_ORIGIN/);
  });
});
