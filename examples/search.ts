import { KleinanzeigenClient, MockProvider } from "kleinanzeigen-api";

const client = new KleinanzeigenClient({
  provider: new MockProvider(),
  timeout: 10_000
});

const result = await client.search({
  query: "iPhone 15 Pro",
  maxPrice: 600,
  shipping: true,
  limit: 20
});

console.log({
  source: result.source,
  listings: result.listings,
  pagination: result.pagination
});
