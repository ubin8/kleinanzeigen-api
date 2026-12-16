import { KleinanzeigenClient, MockProvider } from "kleinanzeigen-api";

const client = new KleinanzeigenClient({ provider: new MockProvider() });
const result = await client.getListing("mock-001");

if (result === null) {
  console.log("Listing not found.");
} else {
  console.log({ source: result.source, listing: result.listing });
}
