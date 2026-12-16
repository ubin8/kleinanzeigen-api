# Live Provider Plan

## Status

Design only. No live provider is implemented because no reviewed source currently provides a verified contract and documented permission for this API’s downstream data use. **PROVIDER=mock** remains the only supported mode. Live-provider failures must never fall back to synthetic data.

## Reusable architecture

The existing boundaries are suitable: **ListingProvider** defines **search(query, signal?)** and **getById(id, signal?)**; **ListingService** bounds calls, propagates cancellation, and validates results against the canonical Zod listing schema; routes own HTTP concerns; **MockProvider** remains deterministic and independently usable. A live adapter should depend on a small injected HTTP client, not Fastify, and should normalize before returning provider results.

## Prerequisites

Before coding, obtain and review:

1. Current first-party endpoint and response documentation, including search/detail semantics, paging, authentication, rate limits, error codes, and versioning.
2. Written authorization for automated read/search access and for displaying the returned fields through this public REST API.
3. Explicit permissions for descriptions, images, retention, attribution, and downstream redistribution; privacy and deletion requirements; and a test/sandbox account where available.
4. If an intermediary is selected, written Kleinanzeigen authorization or sublicensing evidence plus the vendor’s written pass-through/white-label permission.

Credentials must be deployment secrets. Do not add a configurable arbitrary upstream URL; pin the destination to the authorized service host to avoid SSRF and credential exfiltration. Implement an auth flow only from verified documentation.

## Proposed request flow

1. Continue validating public query parameters with **listingSearchQuerySchema**.
2. Translate the normalized query to the documented upstream query without changing the public v1 names or semantics.
3. Send an idempotent request using the injected client, provider timeout, and propagated **AbortSignal**.
4. Validate the upstream payload with a source-specific Zod schema. Reject malformed or unexpected responses as a sanitized provider error.
5. Normalize each result into the existing **Listing** schema and return **ListingSearchResult**. Never infer missing facts.
6. Preserve **data**, pagination, and error envelope shapes. Widen the current literal **meta.source: "mock"** and health provider schema to represent an authorized live mode; existing mock responses must remain **"mock"**. Document the new source value in OpenAPI and README.

If the source has cursor-only pagination, confirm a bounded mapping to public page/limit and accurate **has_next**. Do not scan unbounded result sets to emulate numbered pages. If the mapping cannot preserve existing pagination behavior, stop and propose a separately versioned contract change.

## Normalization and missing data

- Keep IDs and postal codes as strings. Preserve nullable fields as null.
- Convert monetary values through decimal-string/integer-cent handling; reject unsupported currency or inconsistent price semantics rather than rounding silently.
- Map **free**, **on_request**, and negotiable/fixed types only when the upstream meaning is explicit.
- Convert timestamps to ISO 8601 UTC only when their time zone and meaning are known.
- Map condition, shipping, and seller type only when explicitly supplied. Return null otherwise; do not infer them from prose.
- Include image URLs only if the authorization permits their display/redistribution. Do not mirror images by default. Never collect seller contact details.
- Treat a documented upstream listing-not-found response as null; authentication, throttling, malformed data, and upstream failures are not “not found.”

## Reliability and error handling

- Reuse the service-level timeout and cancellation boundary. Pass the abort signal to the HTTP client and stop parsing/normalization after cancellation.
- Keep the authorized host fixed and require TLS. Redact credentials and raw upstream bodies from logs and client responses.
- Respect documented source quotas in addition to the API’s local client rate limit. Avoid unbounded concurrency and caches.
- Retry only safe GET requests, at most once, and only for source-documented transient statuses. Honor **Retry-After** only if it fits within the overall timeout and permitted quota. Never retry auth/permission errors or malformed payloads.
- Map source throttling or outages to existing safe provider errors (**PROVIDER_UNAVAILABLE**, **PROVIDER_TIMEOUT**, or **PROVIDER_ERROR**) without leaking upstream response text. Do not imply the API caller exceeded its local limit when the upstream did.

## Testing plan

Use a fake HTTP client and deterministic upstream fixtures; tests must not call live marketplace services. Cover query mapping, upstream schema failures, nullable fields, exact price conversion, pagination, missing listings, auth failures, cancellation, timeout, documented retry behavior, upstream throttling/outage mapping, and redaction. Keep existing mock-provider tests unchanged and add injection tests proving live mode metadata and errors. Verify generated OpenAPI describes both source modes and does not overstate field guarantees.

## Expected changes and effort

After access and contract approval, expected changes are a live provider adapter and upstream schemas, validated provider configuration/factory, a secret-based auth client if needed, dynamic source metadata in routes/health/OpenAPI, focused unit/integration tests, and setup/security documentation. The public endpoint paths and response property structure can likely remain stable, subject to verified pagination and data rights.

Planning estimate: **3–5 engineering days** after credentials, test access, and a stable contract are provided. Allow another **3–5 days** if cursor pagination, incomplete field mappings, or source-specific authorization behavior needs additional design. Approval and legal review time are unknown and excluded.

## Current blockers

- No verified public marketplace search/read contract or approved credentials.
- No written Kleinanzeigen permission for automated access and downstream REST redistribution.
- Third-party advertised schemas do not establish reliable coverage for price type, condition, shipping, seller type, timestamps, or image rights.
- No confirmed source rate limits, availability commitment, or production support terms for a provider eligible under the project’s authorization requirements.

See [DATA_SOURCES.md](DATA_SOURCES.md) for the source comparison and evidence links. Until these blockers are resolved, use the synthetic **MockProvider** only.
