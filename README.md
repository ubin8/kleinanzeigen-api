# Kleinanzeigen API

[![CI](https://github.com/ubin8/kleinanzeigen-api/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ubin8/kleinanzeigen-api/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) [![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22-339933)](https://nodejs.org/) [![Status](https://img.shields.io/badge/status-experimental-orange)](https://github.com/ubin8/kleinanzeigen-api/issues/2)

A library-first TypeScript SDK for normalized Kleinanzeigen-style listings, with an optional self-hosted REST server. The library currently ships with a deterministic mock provider. It does not retrieve live Kleinanzeigen data.

> **Experimental SDK (0.2.0) — mock data only.** The source is available on GitHub, and the packed library has passed local JavaScript and TypeScript consumer tests. No npm release or live marketplace integration is available yet.

This independent project is not affiliated with, endorsed by, or sponsored by Kleinanzeigen. Mock listings are fictional fixtures and must not be presented as real offers.

[Quick start](#quick-start) · [Search API](#search) · [Custom providers](#custom-providers) · [Development](#development) · [Roadmap](#roadmap)

## Features

- Typed KleinanzeigenClient with search and listing-detail methods.
- Framework-independent ListingProvider interface and injectable providers.
- 72 deterministic synthetic listings with filters, sorting, and pagination.
- Zod validation and typed errors.
- Optional Fastify REST server with Swagger UI and OpenAPI 3.1.
- REST API-key authentication, rate limiting, CORS controls, and trusted-proxy allowlists.
- No maintainer-operated API service, database, cache, or account requirement.

## Installation

**Available now: install from a locally built tarball.** Requires Node.js 22 or later. The SDK is ESM-only and includes TypeScript declarations. The consumer does not need Fastify, Docker, or a running server.

In a development terminal:

~~~sh
git clone https://github.com/ubin8/kleinanzeigen-api.git
cd kleinanzeigen-api
npx --yes --package=npm@11.21.3 -- npm ci --strict-allow-scripts
npm pack
~~~

In a separate consumer project, replace the example path with the actual location of the generated tarball:

~~~sh
npm install /path/to/kleinanzeigen-api/kleinanzeigen-api-0.2.0.tgz
~~~

Run the quick-start example in a TypeScript ESM project or as JavaScript in a `.mjs` file. After a future npm publication, the intended installation command is `npm install kleinanzeigen-api`; that command is not available from the public registry at present.

## Quick start

Select a provider explicitly so synthetic data is visible in the result provenance:

~~~ts
import { KleinanzeigenClient, MockProvider } from "kleinanzeigen-api";

const client = new KleinanzeigenClient({
  provider: new MockProvider(),
  timeout: 10_000
});

const results = await client.search({
  query: "iPhone 15 Pro",
  maxPrice: 600,
  shipping: true,
  limit: 20
});

console.log(results.listings);
console.log(results.source); // "mock"
~~~

The library does not read environment files, start a server, open network connections on import, or write to the console. A provider only performs external requests if its implementation is explicitly selected and called.

## Client configuration

KleinanzeigenClient requires a ListingProvider. The optional timeout defaults to 10 seconds and accepts values from 100 to 30,000 milliseconds. Each client owns its provider and timeout; there is no global configuration.

~~~ts
const client = new KleinanzeigenClient({
  provider: new MockProvider(),
  timeout: 5_000
});
~~~

Pass an AbortSignal as the second argument to cancel an operation:

~~~ts
const controller = new AbortController();
const pending = client.search({ query: "bicycle" }, controller.signal);
controller.abort();
await pending;
~~~

Cancellation rejects the pending operation with the supplied abort reason. Providers receive a signal and should stop their work when it is aborted.

## Search

Search uses camelCase options and returns application data, not an HTTP envelope. Filters, sorting, and pagination are applied by the selected provider.

| Option | Type | Constraints |
|---|---|---|
| query | string | Case-insensitive title/description match; 1–120 characters |
| category | string | Category ID or name; 1–100 characters |
| location | string | City, postal code, or state; 1–100 characters |
| minPrice, maxPrice | number | Finite, nonnegative EUR, at most two decimal places |
| priceType | enum | fixed, negotiable, free, on_request |
| condition | enum | new, like_new, very_good, good, fair, poor |
| sellerType | enum | private, commercial |
| shipping | boolean | Omitted means no filter; false is preserved |
| sort | enum | newest (default), price_asc, price_desc |
| page | integer | 1-based; default 1; offset capped at 10,000 |
| limit | integer | 1–50; default 20 |

Unknown options and unsupported filters such as radius are rejected. Price filters exclude unknown prices. Providers must keep unknown prices/dates last in the relevant sorts, use listing IDs as stable tie-breakers, and report hasNext accurately.

~~~ts
const result = await client.search({
  query: "iphone",
  category: "electronics-phones",
  minPrice: 100,
  maxPrice: 600,
  priceType: "negotiable",
  condition: "very_good",
  sellerType: "private",
  shipping: false,
  sort: "price_asc",
  page: 1,
  limit: 10
});
~~~

The result contains listings, pagination { page, limit, hasNext }, and source. No total count is fabricated. Every listing uses the normalized snake_case data fields already established by the REST API, including explicit nullable values.

## Listing details

getListing returns a source-tagged result or null when the provider reports no matching listing:

~~~ts
const result = await client.getListing("mock-001");

if (result) {
  console.log(result.listing.title);
  console.log(result.source); // "mock"
}
~~~

## Public types

The package exports KleinanzeigenClientOptions, Listing, ListingPrice, ListingLocation, ListingCategory, ListingSeller, ListingCondition, PriceType, ListingSearchOptions, ListingSearchResult, Pagination, ListingProvider, MockProvider, provider result types, Zod model schemas, and typed error classes. Import only from the package root; internal source paths are not part of the compatibility contract.

## Custom providers

Implement ListingProvider for a data source you are authorized to use. It must expose a stable non-empty source label, return normalized listings, apply every supplied search filter, provide deterministic sorting and pagination, validate/normalize its own upstream data, honor AbortSignal where possible, and throw typed provider errors. Do not silently fall back to MockProvider.

~~~ts
import type { ListingProvider } from "kleinanzeigen-api";

const provider: ListingProvider = {
  source: "local-example",
  async search(options, signal) {
    signal?.throwIfAborted();
    // Replace this example with authorized data access and full filter handling.
    return {
      listings: [],
      page: options.page,
      limit: options.limit,
      hasNext: false
    };
  },
  async getById(_id, signal) {
    signal?.throwIfAborted();
    return null;
  }
};
~~~

An executable example is in [examples/custom-provider.ts](examples/custom-provider.ts).

## Errors

The library exports KleinanzeigenError, ValidationError, UnsupportedFilterError, ProviderError, ProviderUnavailableError, ProviderTimeoutError, and ClientConfigurationError. Validation issues contain field paths and safe messages. Provider failures are sanitized; raw upstream responses are not returned.

## Optional REST server

The private package at packages/rest-server consumes the public KleinanzeigenClient API. It preserves the v1 endpoints and response envelope:

- GET /api/v1/health
- GET /api/v1/listings
- GET /api/v1/listings/:id
- GET /docs
- GET /openapi.json

To run it locally, copy .env.example to .env and run npm run dev. The server requires no account or maintainer-issued key; optional API-key protection is configured by the self-hosting operator. It remains optional and is excluded from the core npm tarball.

### Docker self-hosting

~~~sh
docker compose up --build
~~~

The server binds to 0.0.0.0 in the container and publishes on 127.0.0.1:3000 by default. Server configuration and proxy trust are documented in .env.example and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Development

Requirements: Node.js 22 or later and npm 11.21.3. The root package is the SDK; packages/rest-server is a private npm workspace.

~~~sh
npm ci --strict-allow-scripts
npm run dev
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build
npm pack --dry-run
npm run test:package
~~~

The npm install-script policy permits only the reviewed esbuild version in the lockfile. Tests use deterministic fixtures and Fastify injection; they do not call marketplace services.

## Verification

The library and optional REST workspace are checked by [GitHub Actions](https://github.com/ubin8/kleinanzeigen-api/actions). Local verification of the initial 0.2.0 SDK commit on Node.js 22.23.4 and npm 11.21.3 passed strict dependency installation, lint, type checking, 56 automated tests, both builds and the packaged JavaScript/TypeScript consumer smoke tests. Statement coverage was 94.89%. These figures describe that local run, not a live-data or production-readiness guarantee. Docker and real-network REST startup after the migration still require separate verification.

## Roadmap

- v0.2.0: library-first client, provider API, optional REST workspace, consumer tests, and package build.
- v0.3.0: categories, location search, bounded cache, and more normalized metadata.
- v1.0.0: stable SDK and REST contracts, complete deployment/security documentation, and an authorized live provider only if access is granted.
- Future: price statistics/history, similar listings, notifications, webhooks, Python SDK, MCP server, and other authorized providers.

See [docs/ROADMAP.md](docs/ROADMAP.md), [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md), and [docs/LIVE_PROVIDER_PLAN.md](docs/LIVE_PROVIDER_PLAN.md). Planned features are not implemented. Track [SDK migration (#1)](https://github.com/ubin8/kleinanzeigen-api/issues/1), [release preparation (#2)](https://github.com/ubin8/kleinanzeigen-api/issues/2), and [authorized data access (#3)](https://github.com/ubin8/kleinanzeigen-api/issues/3).

## Data access limitations

The included provider generates synthetic fixture data only. An authorized live integration has not been established. A custom provider must respect platform terms, access permissions, privacy obligations, and redistribution rights. Do not scrape, reverse-engineer authentication, bypass CAPTCHAs or access restrictions, or treat a third-party API key as platform authorization.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) for workflow and [SECURITY.md](SECURITY.md) for reporting vulnerabilities. Public exports and the existing REST v1 contract are compatibility surfaces. Document breaking library changes and use a major version for released breaking changes.

## License and non-affiliation

Original project code is licensed under the [MIT License](LICENSE). The license does not apply to third-party marketplace data. This independent project is not affiliated with, endorsed by, or sponsored by Kleinanzeigen.
