# Changelog

## 0.2.0 — Library-first architecture

- Added the public ESM KleinanzeigenClient, camelCase search options, typed results, and framework-independent errors.
- Exported the provider interface and MockProvider from the package root and generated TypeScript declarations.
- Moved the Fastify server into a private workspace that consumes the same public client while preserving REST v1 endpoints and response envelopes.
- Added consumer examples, package tarball checks, and JavaScript/TypeScript installation smoke tests.
- Kept synthetic data as the only built-in provider; no live marketplace integration was added.

## 0.1.0 — Foundation and listings MVP

- Added validated TypeScript/Fastify application configuration and dependency-injected app factory.
- Added Zod listing/query/error contracts and deterministic mock provider with 72 synthetic fixtures.
- Added health, listing search, and listing detail endpoints with filtering, sorting, pagination, and provider timeout handling.
- Added optional API-key authentication, rate limiting, security headers, CORS configuration, Swagger UI, and OpenAPI.
- Added Vitest coverage, Docker/Compose files, GitHub Actions CI, and project documentation.
