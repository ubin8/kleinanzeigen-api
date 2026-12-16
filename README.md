# Kleinanzeigen API

An independent, open-source TypeScript SDK for working with Kleinanzeigen listing data through modular providers.

> **Work in progress:** The SDK is currently being refactored from a REST-first prototype into a library-first package. Real Kleinanzeigen marketplace data is not available through this project at present. The existing mock provider uses synthetic listings only.

## Project goals

- Use the SDK directly in JavaScript and TypeScript applications without running a dedicated API server.
- Provide a typed interface for listing search, filters, pagination and listing details.
- Support interchangeable data providers, input validation and predictable error handling.
- Offer an optional self-hosted REST server for HTTP-based integrations.
- Keep the core library lightweight and independently testable.

## Planned usage

The following example illustrates the intended public SDK interface. It is not yet a released API.

```ts
import { KleinanzeigenClient, MockProvider } from "kleinanzeigen-api";

const client = new KleinanzeigenClient({
  provider: new MockProvider(),
});

const results = await client.search({
  query: "iPhone",
  maxPrice: 600,
  limit: 10,
});

console.log(results);
```

This example uses synthetic data, not real marketplace listings. Installation instructions and supported exports will be documented after package verification. No npm release is announced here.

## Roadmap

| Milestone | Status |
| --- | --- |
| REST API and mock-provider foundation | Local prototype completed |
| Library-first SDK migration | In progress |
| npm packaging and consumer tests | Pending |
| Optional REST server compatibility | Pending migration verification |
| Authorized live data provider | Blocked by data access |

Follow the [library migration](https://github.com/ubin8/kleinanzeigen-api/issues/1), [release preparation](https://github.com/ubin8/kleinanzeigen-api/issues/2) and [data access research](https://github.com/ubin8/kleinanzeigen-api/issues/3) for progress.

## Data access

The project does not currently have a verified, authorized marketplace search interface. A live provider depends on documented access, appropriate permissions and a stable upstream contract. The SDK will not silently substitute synthetic data for failed live requests.

## Contributing

Feedback, bug reports and suggestions are welcome through [GitHub Issues](https://github.com/ubin8/kleinanzeigen-api/issues). Development and contribution instructions will be added when the SDK migration is complete.

## License and affiliation

The intended license is MIT; the license file will accompany the source code.

This is an independent community project and is not affiliated with, endorsed by or an official product of Kleinanzeigen.

---

This preliminary README will be updated after the SDK refactoring and verification.
