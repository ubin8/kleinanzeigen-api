# Architecture

The root package is a framework-independent TypeScript library. The REST server is a private optional npm workspace and consumes the SDK through its public package exports.

~~~text
Consumer application
  → KleinanzeigenClient
  → validation and ListingService
  → ListingProvider interface
  → provider implementation

HTTP client
  → optional Fastify REST server
  → KleinanzeigenClient
  → same library/provider pipeline
~~~

## Library modules

- src/index.ts is the stable public export surface.
- src/client/kleinanzeigen-client.ts validates explicit client configuration and exposes search and getListing.
- src/schemas/listing.schema.ts defines the normalized listing and camelCase search option schemas.
- src/services/listing.service.ts validates client input/provider output, enforces timeouts, propagates cancellation, and attaches source provenance.
- src/providers/provider.interface.ts defines the source-independent contract. src/providers/mock/ provides 72 deterministic synthetic fixtures.
- src/errors/ contains framework-independent typed errors.

## Optional REST package

packages/rest-server/ contains environment loading, Fastify app/server startup, routes, REST snake_case query schemas, API-key authentication, rate limiting, CORS, security headers, proxy configuration, Swagger, and OpenAPI. Routes translate the established REST contract into the SDK's camelCase options and translate SDK errors into the existing HTTP response envelope. They do not access providers directly.

The private server package is excluded from the core npm tarball. Installing the core library does not install Fastify or require server configuration.

## Provider contract

Providers implement search with normalized options and optional AbortSignal, getById, and a stable source label. They return normalized Listing values and must handle filters, deterministic ordering, and pagination accurately. The SDK validates provider output. MockProvider always reports source mock. Missing data remains null.

External providers must be authorized and must not expose seller contact details. Provider failures never cause a silent switch to synthetic data. See [DATA_SOURCES.md](DATA_SOURCES.md) and [LIVE_PROVIDER_PLAN.md](LIVE_PROVIDER_PLAN.md) for the current access blocker.

## Runtime and import behavior

The core library accepts configuration in its constructor, has no global mutable client state, and performs no server startup, environment-file reads, logging, or network activity when imported. Only calling methods on a client invokes its explicitly selected provider.

The REST server retains optional API-key authentication, a bounded in-memory rate-limit store, explicit CORS origins, Helmet headers, redacted structured logs, request limits, graceful shutdown, and proxy trust disabled by default. When proxy trust is enabled, it accepts only configured IP/CIDR ranges.

## Planned work

Categories, location search, caching, reliable radius filters, statistics, history, similar listings, notifications, webhooks, additional SDKs, MCP support, and a live marketplace provider remain planned features.
