# Marketplace Data Sources

Research snapshot: 16 December 2026. This is a feasibility review, not legal advice. “Verified” means confirmed in a primary source; “vendor claim” means stated by a service provider and not independently verified. Availability, prices, terms, and limits can change.

## Finding

No source reviewed currently meets all three requirements for a live provider: a verifiable data contract, permission to access Kleinanzeigen data, and permission to redistribute that data through this API. Keep **MockProvider** as the only configured provider. In particular, do not treat public page access or an API key from an intermediary as Kleinanzeigen authorization.

## Official Kleinanzeigen sources

### Developer and professional seller APIs

- [Kleinanzeigen Developer portal](https://developer.kleinanzeigen.de/docs/general/) and [listing API reference](https://developer.kleinanzeigen.de/docs/listing/api) are the official starting points. Their existence is verified, but a generally available marketplace discovery contract, its scopes, application process, limits, and redistribution terms could not be verified from accessible documentation.
- [A third-party generated API catalog](https://apis.io/apis/kleinanzeigen/kleinanzeigen-api/) reports a client-credentials token flow and listing operations scoped to an authenticated seller’s own listings. The catalog says its contract was generated from documentation and is not Kleinanzeigen’s own document. Treat its paths, scopes, fields, and authentication details as unverified until confirmed in current first-party documentation and an approved developer account.
- No public search-across-marketplace operation, pagination contract, pricing, or rate limit was verified. The reported own-listing management scope would not satisfy public search by itself.
- Authentication, exact response fields, service availability, and ongoing contract/version maintenance for a read/search integration remain unknown. First-party access would be the most compatible option if Kleinanzeigen grants the required scope; it would need a small adapter and source-specific normalization.
- **Fit:** best option if Kleinanzeigen grants a documented read/search scope and explicit downstream display rights. Do not implement from generated or guessed contracts.

### Seller feed integration

- Kleinanzeigen’s [OnOffice / Immobilien integration guide](https://themen.kleinanzeigen.de/media/files/58/eb/58eb5229-a8a7-4b07-90f4-413772d7fefa/260915_kla_re_nc_anleitungen_office.pdf) documents an OpenImmo 1.27 feed delivered over account-configured FTP. This is a publishing path for a seller’s own property listings, not a read/search API for marketplace listings.
- The guide implies an eligible seller/office setup and FTP credentials; public pricing, API-style pagination, query limits, and a general read permission are not specified there.
- This is a seller-managed feed rather than a query service. Availability and maintenance depend on the seller’s account, feed producer, and FTP setup; no public service-level commitment was found. It does not fit listing search or detail retrieval.
- **Fit:** unsuitable for this API’s cross-marketplace search contract.

### Terms and access restrictions

- [Kleinanzeigen Terms of Use](https://themen.kleinanzeigen.de/nutzungsbedingungen/) §5 prohibit automated collection with crawlers, spiders, scrapers, or similar tools without Kleinanzeigen’s express written consent. The terms also restrict copying or distributing content beyond its intended use without prior consent and prohibit circumventing access restrictions.
- **Implication:** a service that collects public pages is not an authorized source on that fact alone. Obtain written authorization covering automated access and this API’s downstream use before any such integration.

## Third-party data services

These are vendor-published capabilities, not independently verified guarantees or proof of Kleinanzeigen authorization.

### API.SH

- [Kleinanzeigen API page](https://api.sh/kleinanzeigen-api), [general documentation](https://api.sh/docs), and [terms](https://api.sh/legal/terms).
- The vendor advertises search, listing-detail, and seller/shop operations, with search filters including text, category, location, radius, price, seller, and sort. Its documentation describes page/next-page navigation. Search and detail are described as credit-metered; public pages have advertised a free monthly allowance and pricing around US$1–2 per 1,000 calls depending on plan. Confirm the current plan and per-operation cost before procurement.
- Advertised response content includes listing IDs, titles, prices, URLs, dates, and detail-page description, image, and location information; seller/shop operations expose public seller summaries. The exact upstream schema, nullable-field frequency, and field rights need confirmation. General documentation does not establish a guaranteed endpoint rate; credit entitlements apply.
- The service requires a vendor account credential. The general docs describe a 24-hour default cache and a freshness option; that controls vendor data freshness, not an SLA. They describe typical request durations of a few seconds with occasional longer calls, and do not provide a dependable per-endpoint availability commitment. Maintenance of the upstream adapter is vendor-controlled, so contract changes or endpoint withdrawal could require prompt client updates.
- The vendor describes data sourced from public web pages and does not document a Kleinanzeigen partner authorization. Its terms warn endpoints can change or stop, do not grant rights to underlying copyrighted content, and prohibit reselling API access as a competing API or under another brand without a written partner/white-label agreement.
- **Fit:** the advertised search/detail operations and page navigation could map technically to the interface, subject to payload validation. It is not suitable without written Kleinanzeigen authorization plus API.SH rights for this service’s downstream API use. Vendor-listed fields and latency are not guaranteed.

### Kleinanzeigen Agent

- [Documentation](https://kleinanzeigen-agent.de/dokumentation), [service and pricing](https://kleinanzeigen-agent.de/), and [terms](https://kleinanzeigen-agent.de/agb).
- Vendor documentation advertises search, listing detail, seller, category, and location operations; API-key authentication; page-based results; and filters such as category, location, radius, price, and seller type. It describes IDs, titles, prices, URLs, and dates in search responses, and descriptions, images, and location/details for listing detail. Exact field availability and mapping for condition, shipping, price type, and seller classification remain unverified.
- The pricing page has advertised a free tier at 30 requests/minute, Starter at €19/month with 5,000 credits and 120 requests/minute, and Pro at €49/month with 25,000 credits and 600 requests/minute. Limits and credit costs are plan-dependent and must be reconfirmed before use; no contractual uptime guarantee was found.
- Its terms expressly state there is no official Kleinanzeigen permission, license, certification, or partnership (§2). They place lawful-use responsibility on the customer and restrict resale or large-volume redistribution as a separate data product without a separate agreement (§5).
- The API key and documented page-based calls are a plausible technical adapter shape. Expected reliability is unverified: the vendor terms say Kleinanzeigen can block the service, and no uptime commitment was found. Upstream changes and tier limits would require ongoing vendor monitoring.
- **Fit:** not suitable for this API without both platform authorization and an agreement permitting pass-through redistribution. A vendor API key alone does not resolve either restriction.

### ListingRail

- [Kleinanzeigen source page](https://listingrail.com/sources/kleinanzeigen/).
- The vendor advertises listing IDs, URLs, titles, location/address fields, prices, property attributes, and photos. The source page does not establish platform authorization, the full search/detail contract, pagination or rate limits, a redistribution license for this API, or reliable coverage of condition, shipping, and seller type. Vendor pricing has advertised a small free allowance and about US$29 per 10,000 listings; confirm current price, billing unit, and access method directly.
- Search/filter behavior and access authentication were not sufficiently documented on the reviewed source page. The vendor has advertised a free allowance and paid per-listing tiers elsewhere; current price and included fields need direct confirmation. Availability and maintenance commitments were not found.
- **Fit:** insufficiently documented and not eligible for implementation without written permission and a verifiable contract.

## Open-source references

- [DanielWTE/ebay-kleinanzeigen-api](https://github.com/DanielWTE/ebay-kleinanzeigen-api) and [monkrel/kleinanzeigen-api](https://github.com/monkrel/kleinanzeigen-api) are unofficial client/wrapper projects that illustrate search/detail normalization patterns. They are community-maintained code, not hosted data contracts: no platform authorization, uptime, rate limits, commercial pricing, or redistribution rights were established. Their software licenses do not grant permission to access or redistribute marketplace data. Do not port scraping, undocumented mobile API, or access-control workarounds.
- Scraper actors and similar projects are excluded as data-source candidates for the same reason.

## Field feasibility

| Public field | Official general read/search API | Third-party services reviewed | Normalization rule if later authorized |
|---|---|---|---|
| Listing ID, title, URL | Not verified | Advertised by API.SH and Kleinanzeigen Agent | Preserve source ID as a string; validate URL. |
| Description, images | Not verified | Detail fields advertised; exact coverage and image rights unverified | Use null when absent; include images only where redistribution is licensed; do not mirror them by default. |
| Price and price type | Not verified | Price advertised; exact price-type semantics unverified | Convert only documented currency/value semantics; use integer cents internally; unknown type is null. |
| Category and location | Not verified | Search/category/location advertised; ListingRail has property location fields | Map only stable documented IDs/names; keep postal codes as strings. |
| Creation timestamp | Not verified | Dates advertised by some vendors; meaning/time zone unverified | Convert only timestamps with known timezone/semantics to UTC; otherwise null. |
| Condition, shipping | Not verified | Coverage not established | Preserve as nullable; never infer from description or category. |
| Seller type | Not verified | Seller/shop and seller filters advertised; normalized type coverage unverified | Return only private/commercial when explicitly documented; never expose contact details. |

Vendor capability statements are not a guarantee that every record contains every field. The existing schema permits unavailable values to be null; it cannot make missing upstream facts reliable.

## Decision

Request a direct written integration agreement and current first-party API documentation from Kleinanzeigen before implementation. If using an intermediary, require both Kleinanzeigen authorization (or a verifiable sublicense) and the intermediary’s written permission for this project to redistribute the returned data through its own REST API. See [LIVE_PROVIDER_PLAN.md](LIVE_PROVIDER_PLAN.md) for the conditional adapter design and prerequisites.
