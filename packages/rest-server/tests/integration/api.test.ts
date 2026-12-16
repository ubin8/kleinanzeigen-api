import type { FastifyInstance } from "fastify";
import { afterEach, describe, expect, it } from "vitest";
import {
  KleinanzeigenClient,
  MockProvider,
  ProviderUnavailableError,
  type ListingProvider,
  type NormalizedListingSearchOptions,
  type ProviderSearchResult
} from "kleinanzeigen-api";
import { buildApp } from "../../src/app.js";
import { testConfig } from "../test-config.js";

const openedApps: FastifyInstance[] = [];

async function openApp(options: Parameters<typeof buildApp>[0] = {}): Promise<FastifyInstance> {
  const app = await buildApp({ config: testConfig(), ...options });
  openedApps.push(app);
  return app;
}

function providerWith(
  overrides: Partial<ListingProvider> = {}
): ListingProvider {
  return {
    source: "test-provider",
    async search(query: NormalizedListingSearchOptions): Promise<ProviderSearchResult> {
      return { listings: [], page: query.page, limit: query.limit, hasNext: false };
    },
    async getById(): Promise<null> {
      return null;
    },
    ...overrides
  };
}

afterEach(async () => {
  await Promise.all(openedApps.splice(0).map((app) => app.close()));
});

describe("optional REST server", () => {
  it("preserves the v1 search response and reports mock provenance", async () => {
    const app = await openApp();
    const response = await app.inject({ method: "GET", url: "/api/v1/listings?q=iphone" });
    const body = response.json();

    expect(response.statusCode).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.some((listing: { id: string }) => listing.id === "mock-001")).toBe(true);
    expect(body.pagination).toEqual({ page: 1, limit: 20, has_next: false });
    expect(body.meta).toEqual({ source: "mock" });
  });

  it("maps REST snake_case filters to client options without changing endpoint semantics", async () => {
    let received: NormalizedListingSearchOptions | undefined;
    const provider = providerWith({
      async search(query): Promise<ProviderSearchResult> {
        received = query;
        return { listings: [], page: query.page, limit: query.limit, hasNext: false };
      }
    });
    const app = await openApp({ provider });
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/listings?q=iphone&min_price=100&max_price=600&price_type=negotiable&seller_type=private&shipping=false"
    });
    expect(response.statusCode).toBe(200);
    expect(received).toMatchObject({
      query: "iphone",
      minPrice: 100,
      maxPrice: 600,
      priceType: "negotiable",
      sellerType: "private",
      shipping: false
    });
    expect(response.json().meta).toEqual({ source: "test-provider" });
  });

  it("returns HTTP 200 for an empty search", async () => {
    const app = await openApp();
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/listings?q=no-synthetic-match"
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      success: true,
      data: [],
      pagination: { has_next: false }
    });
  });

  it("rejects malformed, unknown, and unsupported query parameters", async () => {
    const app = await openApp();
    const unknown = await app.inject({ method: "GET", url: "/api/v1/listings?typo=1" });
    const invalidPrice = await app.inject({
      method: "GET",
      url: "/api/v1/listings?min_price=600&max_price=100"
    });
    const unsupported = await app.inject({ method: "GET", url: "/api/v1/listings?radius=20" });

    expect(unknown.statusCode).toBe(400);
    expect(unknown.json().error.code).toBe("VALIDATION_ERROR");
    expect(invalidPrice.statusCode).toBe(400);
    expect(invalidPrice.json().error.code).toBe("VALIDATION_ERROR");
    expect(unsupported.statusCode).toBe(400);
    expect(unsupported.json().error.code).toBe("FILTER_NOT_SUPPORTED");
  });

  it("returns listing details and a structured not-found error", async () => {
    const app = await openApp();
    const found = await app.inject({ method: "GET", url: "/api/v1/listings/mock-001" });
    const missing = await app.inject({ method: "GET", url: "/api/v1/listings/not-a-listing" });

    expect(found.statusCode).toBe(200);
    expect(found.json()).toMatchObject({
      success: true,
      data: { id: "mock-001", price: { currency: "EUR" } },
      meta: { source: "mock" }
    });
    expect(found.json().pagination).toBeUndefined();
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error.code).toBe("LISTING_NOT_FOUND");
  });

  it("exposes the selected client source through the public health endpoint", async () => {
    const client = new KleinanzeigenClient({ provider: providerWith() });
    const app = await openApp({ client });
    const response = await app.inject({ method: "GET", url: "/api/v1/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      success: true,
      data: { status: "ok", version: "0.2.0", provider: "test-provider" }
    });
  });

  it("keeps listing endpoints open when API-key authentication is disabled", async () => {
    const app = await openApp();
    const response = await app.inject({ method: "GET", url: "/api/v1/listings?limit=1" });
    expect(response.statusCode).toBe(200);
  });

  it("requires a correct X-API-Key only when authentication is enabled", async () => {
    const secret = "s".repeat(40);
    const app = await openApp({ config: testConfig({ apiKeyEnabled: true, apiKey: secret }) });
    const missing = await app.inject({ method: "GET", url: "/api/v1/listings" });
    const invalid = await app.inject({
      method: "GET",
      url: "/api/v1/listings",
      headers: { "x-api-key": "wrong" }
    });
    const valid = await app.inject({
      method: "GET",
      url: "/api/v1/listings?limit=1",
      headers: { "x-api-key": secret }
    });

    expect(missing.statusCode).toBe(401);
    expect(invalid.statusCode).toBe(401);
    expect(missing.json().error.code).toBe("UNAUTHORIZED");
    expect(valid.statusCode).toBe(200);
  });

  it("applies the configured per-client rate limit with the standard error envelope", async () => {
    const app = await openApp({ config: testConfig({ rateLimitMax: 1 }) });
    const first = await app.inject({ method: "GET", url: "/api/v1/listings?limit=1" });
    const second = await app.inject({ method: "GET", url: "/api/v1/listings?limit=1" });
    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(429);
    expect(second.json()).toMatchObject({ success: false, error: { code: "RATE_LIMIT_EXCEEDED" } });
  });

  it("ignores spoofed forwarded addresses when proxy trust is disabled", async () => {
    const app = await openApp({ config: testConfig({ rateLimitMax: 1 }) });
    const first = await app.inject({
      method: "GET",
      url: "/api/v1/listings?limit=1",
      remoteAddress: "203.0.113.5",
      headers: { "x-forwarded-for": "198.51.100.1" }
    });
    const spoofed = await app.inject({
      method: "GET",
      url: "/api/v1/listings?limit=1",
      remoteAddress: "203.0.113.5",
      headers: { "x-forwarded-for": "198.51.100.2" }
    });

    expect(first.statusCode).toBe(200);
    expect(spoofed.statusCode).toBe(429);
  });

  it("trusts forwarded addresses only from explicitly configured proxy IPs", async () => {
    const app = await openApp({
      config: testConfig({ rateLimitMax: 1, trustedProxies: ["192.0.2.0/24"] })
    });
    const untrustedFirst = await app.inject({
      method: "GET",
      url: "/api/v1/listings?limit=1",
      remoteAddress: "203.0.113.5",
      headers: { "x-forwarded-for": "198.51.100.1" }
    });
    const untrustedSpoof = await app.inject({
      method: "GET",
      url: "/api/v1/listings?limit=1",
      remoteAddress: "203.0.113.5",
      headers: { "x-forwarded-for": "198.51.100.2" }
    });
    const trustedFirst = await app.inject({
      method: "GET",
      url: "/api/v1/listings?limit=1",
      remoteAddress: "192.0.2.10",
      headers: { "x-forwarded-for": "198.51.100.1" }
    });
    const trustedSecondClient = await app.inject({
      method: "GET",
      url: "/api/v1/listings?limit=1",
      remoteAddress: "192.0.2.10",
      headers: { "x-forwarded-for": "198.51.100.2" }
    });

    expect(untrustedFirst.statusCode).toBe(200);
    expect(untrustedSpoof.statusCode).toBe(429);
    expect(trustedFirst.statusCode).toBe(200);
    expect(trustedSecondClient.statusCode).toBe(200);
  });

  it("enables CORS only for configured explicit origins", async () => {
    const app = await openApp({
      config: testConfig({ corsEnabled: true, corsOrigins: ["https://client.example.test"] })
    });
    const allowed = await app.inject({
      method: "GET",
      url: "/api/v1/health",
      headers: { origin: "https://client.example.test" }
    });
    const rejected = await app.inject({
      method: "GET",
      url: "/api/v1/health",
      headers: { origin: "https://unlisted.example.test" }
    });
    expect(allowed.headers["access-control-allow-origin"]).toBe("https://client.example.test");
    expect(rejected.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("maps provider failures without returning raw provider messages", async () => {
    const provider = providerWith({
      async search(): Promise<ProviderSearchResult> {
        throw new Error("private upstream response");
      }
    });
    const app = await openApp({ provider });
    const response = await app.inject({ method: "GET", url: "/api/v1/listings" });
    expect(response.statusCode).toBe(502);
    expect(response.json().error.code).toBe("PROVIDER_ERROR");
    expect(response.body).not.toContain("private upstream response");
  });

  it("preserves a safe provider-unavailable error", async () => {
    const provider = providerWith({
      async search(): Promise<ProviderSearchResult> {
        throw new ProviderUnavailableError();
      }
    });
    const app = await openApp({ provider });
    const response = await app.inject({ method: "GET", url: "/api/v1/listings" });
    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe("PROVIDER_UNAVAILABLE");
  });

  it("enforces provider timeouts and signals cancellation", async () => {
    const provider = providerWith({
      search(_query, signal): Promise<ProviderSearchResult> {
        return new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        });
      }
    });
    const app = await openApp({
      provider,
      config: testConfig({ providerTimeoutMs: 100 })
    });
    const response = await app.inject({ method: "GET", url: "/api/v1/listings" });
    expect(response.statusCode).toBe(504);
    expect(response.json().error.code).toBe("PROVIDER_TIMEOUT");
  });

  it("serves Swagger UI and generated OpenAPI with public routes", async () => {
    const app = await openApp();
    const docs = await app.inject({ method: "GET", url: "/docs/" });
    const docsRoot = await app.inject({ method: "GET", url: "/docs" });
    const openapi = await app.inject({ method: "GET", url: "/openapi.json" });
    const specification = openapi.json();

    expect(docs.statusCode).toBe(200);
    expect(docs.body).toContain("Swagger UI");
    expect([200, 301, 302, 307, 308]).toContain(docsRoot.statusCode);
    expect(openapi.statusCode).toBe(200);
    expect(specification.openapi).toBe("3.1.0");
    expect(specification.paths["/api/v1/listings"]).toBeDefined();
    expect(specification.components.securitySchemes.ApiKeyAuth.name).toBe("X-API-Key");
    expect(
      specification.paths["/api/v1/listings"].get.parameters.map(
        (parameter: { name: string }) => parameter.name
      )
    ).toContain("shipping");
  });

  it("returns safe route-not-found errors and security headers", async () => {
    const app = await openApp();
    const response = await app.inject({ method: "GET", url: "/missing-route" });
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe("ROUTE_NOT_FOUND");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("rejects conflicting client and provider injection", async () => {
    await expect(
      buildApp({
        config: testConfig(),
        client: new KleinanzeigenClient({ provider: new MockProvider() }),
        provider: new MockProvider()
      })
    ).rejects.toThrow(/either client or provider/i);
  });
});
