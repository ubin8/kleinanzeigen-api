# Roadmap

## v0.1.0 — REST foundation (implemented)

- Validated server configuration, modular provider contract, and synthetic MockProvider.
- Health endpoint, error handling, listing search/details, Swagger, security controls, Docker, and CI.

## v0.2.0 — Library-first SDK (implemented; release pending)

- Public ESM KleinanzeigenClient with camelCase search options and typed results/errors.
- Stable public exports and generated TypeScript declarations.
- Explicit provider injection, cancellation, timeout enforcement, and source provenance.
- Private optional Fastify workspace using the same SDK while preserving REST v1.
- Executable TypeScript examples, package tarball checks, and JavaScript/TypeScript consumer smoke tests.

## v0.3.0 — Extended functionality

- Categories and location search.
- Bounded TTL caching.
- Geographic radius filtering when reliable coordinates are available.
- Additional normalized listing metadata.

## v1.0.0 — Stable release

- Stable SDK and REST contracts with migration documentation.
- Security review and deployment guidance.
- Authorized live provider only if access and redistribution rights have been established.

## Future features

- Price statistics and price history.
- Similar listings and notifications.
- Webhooks.
- Python SDK and MCP server.
- Additional authorized marketplace providers.

These features are planned. No nonfunctional endpoints or live marketplace collection are included.
