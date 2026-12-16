# Repository Guidelines

## Project Overview

The root npm package is a TypeScript ESM SDK. It provides a normalized listing model, a public KleinanzeigenClient, the ListingProvider contract, typed errors, and a deterministic MockProvider with synthetic data. A private optional Fastify REST server lives in packages/rest-server and consumes the SDK through its public package API. The project is not affiliated with Kleinanzeigen.

## Architecture and Package Boundaries

- Keep reusable models, Zod schemas, provider contracts, normalization, validation, timeouts, and client behavior in src/.
- Keep HTTP routes, environment loading, Fastify plugins, OpenAPI, API-key authentication, rate limiting, proxy trust, and server startup in packages/rest-server/.
- The REST server must call KleinanzeigenClient; do not duplicate provider or search logic in routes.
- Providers must be independent of Fastify, validate and normalize their source data, honor AbortSignal where practical, and expose a non-empty source label.
- Require an explicit provider when constructing KleinanzeigenClient. Never silently fall back from another provider to MockProvider.
- Keep imports side-effect free: importing the package must not read environment files, start listeners, make requests, or log.
- Preserve docs/DATA_SOURCES.md and docs/LIVE_PROVIDER_PLAN.md. Do not invent upstream contracts or implement unauthorized collection.

## Public API and Compatibility

src/index.ts is the deliberate package export surface. Consumers must not need internal source paths. Treat exported names, signatures, schemas, types, result shapes, error classes, Node support, and ESM entry points as public compatibility commitments.

Use semantic versioning. Keep compatible additions within a minor release. A released breaking SDK change requires a major version and migration notes. Preserve the existing REST v1 endpoint paths, snake_case query names, response envelopes, status codes, and security behavior; document any approved contract change.

Library results use camelCase pagination and include the provider source. Listing fields retain the normalized public data shape, including snake_case properties where already established. Mock data must always be identifiable as synthetic.

## TypeScript and Naming

- Keep TypeScript strict mode enabled; avoid any, unsafe assertions, suppression comments, and non-null assertions.
- Infer public model types from Zod schemas where practical. Validate public input and provider output at runtime.
- Use camelCase for JavaScript APIs and identifiers, PascalCase for types/classes, kebab-case files, UPPER_SNAKE_CASE environment variables, and snake_case listing/REST JSON fields.
- Keep errors framework-independent in the library. Map them to HTTP status codes only in the REST package.

## Dependencies and Configuration

The root package is the only package intended for npm distribution. Keep its runtime dependencies minimal; Fastify, Swagger, Helmet, CORS, and HTTP rate limiting belong only to the private REST workspace. Do not advertise CommonJS or browser support unless implemented and tested.

Use npm 11.21.3 and preserve package-lock.json. Install with npm ci --strict-allow-scripts. Keep the reviewed, exact esbuild install-script approval; never enable arbitrary dependency scripts globally. Validate client options programmatically. Only the optional server reads .env and process environment.

## Testing and Verification

Use deterministic Vitest tests with no live marketplace calls. Cover client validation, provider filtering/sorting/pagination, cancellation, timeout, failures, custom providers, multiple clients, public imports, consumer compatibility, import side effects, and REST behavior. Maintain at least 85% coverage for core SDK logic.

Before completing a substantial change, run:

~~~sh
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run build
npm pack --dry-run
npm run test:package
~~~

The package smoke check must install and exercise the produced tarball from a temporary consumer project, including JavaScript imports and TypeScript declarations. Run Docker verification when Docker configuration changes and Docker is available. Report only checks actually run.

## Security

Do not include credentials, private seller contact details, real listing data, or sensitive provider responses in fixtures, logs, examples, or errors. Keep REST API-key handling, rate limits, secure headers, CORS defaults, and IP/CIDR proxy trust within the optional server. Proxy trust remains disabled unless explicit trusted ranges are configured.

Do not scrape, reverse-engineer authentication, bypass platform restrictions, or imply that mock data is real. A future live provider requires verified documentation, authorization, data-use rights, and documented rate limits. Its failures must remain explicit.

## Documentation and Examples

Keep README.md focused on direct SDK use, with the REST server clearly optional. Maintain executable examples in examples/ and compile them against an installed package tarball. Keep architecture, roadmap, security, data-source, and live-provider documents aligned with implementation; distinguish implemented features from plans.

## Package Publication

Do not publish, tag, release, or deploy without explicit authorization. Before an authorized release, confirm the npm name is available, review npm pack --dry-run output, verify package metadata and generated declarations, inspect dependencies and credentials, and test installation in a clean consumer project.

## Definition of Done

A change is complete when SDK behavior is validated and typed, existing REST v1 behavior remains compatible, tests and required checks pass, the packed library installs and works through its public exports, documentation matches reality, and no unauthorized live data collection or unrelated change is introduced.
