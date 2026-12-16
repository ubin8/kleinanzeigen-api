import { afterEach, describe, expect, it, vi } from "vitest";
import {
  KleinanzeigenClient,
  MockProvider,
  ProviderError,
  ProviderTimeoutError,
  UnsupportedFilterError,
  ValidationError,
  listingPriceSchema,
  listingSearchOptionsSchema,
  type ListingProvider,
  type ListingSearchOptions,
  type NormalizedListingSearchOptions,
  type ProviderSearchResult
} from "../../src/index.js";
import type { Listing } from "../../src/index.js";
import { mockListings } from "../../src/providers/mock/mock.data.js";

const provider = new MockProvider();

function query(input: ListingSearchOptions = {}): NormalizedListingSearchOptions {
  return listingSearchOptionsSchema.parse(input);
}

function clientWith(customProvider: ListingProvider = provider, timeout = 10000): KleinanzeigenClient {
  return new KleinanzeigenClient({ provider: customProvider, timeout });
}

describe("MockProvider fixtures and search", () => {
  it("contains deterministic synthetic listings with unique string IDs", () => {
    expect(mockListings.length).toBeGreaterThanOrEqual(60);
    expect(new Set(mockListings.map((listing) => listing.id)).size).toBe(mockListings.length);
    expect(mockListings[0]).toMatchObject({
      id: "mock-001",
      title: "iPhone 15 Pro 128GB",
      price: { amount: 550, currency: "EUR", type: "negotiable" },
      location: { postal_code: "60311" }
    });
  });

  it("matches titles and descriptions without case sensitivity", async () => {
    const lower = await provider.search(query({ query: "iphone" }));
    const upper = await provider.search(query({ query: "IPHONE" }));
    expect(lower.listings.length).toBeGreaterThan(0);
    expect(lower.listings.map((listing) => listing.id)).toEqual(upper.listings.map((listing) => listing.id));
  });

  it("filters by category and location", async () => {
    const byCategory = await provider.search(query({ category: "electronics-phones" }));
    const byPostalCode = await provider.search(query({ location: "10115" }));
    expect(byCategory.listings.length).toBeGreaterThan(0);
    expect(byCategory.listings.every((listing) => listing.category?.id === "electronics-phones")).toBe(true);
    expect(byPostalCode.listings.every((listing) => listing.location?.postal_code === "10115")).toBe(true);
  });

  it("filters price bounds and price type", async () => {
    const minimumOnly = await provider.search(query({ minPrice: 100 }));
    const maximumOnly = await provider.search(query({ maxPrice: 100 }));
    const bounded = await provider.search(query({ minPrice: 100, maxPrice: 600 }));
    const free = await provider.search(query({ priceType: "free" }));
    expect(minimumOnly.listings.length).toBeGreaterThan(0);
    expect(maximumOnly.listings.length).toBeGreaterThan(0);
    expect(minimumOnly.listings.every((listing) => listing.price.amount !== null && listing.price.amount >= 100)).toBe(true);
    expect(maximumOnly.listings.every((listing) => listing.price.amount !== null && listing.price.amount <= 100)).toBe(true);
    expect(bounded.listings.length).toBeGreaterThan(0);
    expect(
      bounded.listings.every(
        (listing) => listing.price.amount !== null && listing.price.amount >= 100 && listing.price.amount <= 600
      )
    ).toBe(true);
    expect(free.listings.every((listing) => listing.price.type === "free" && listing.price.amount === 0)).toBe(true);
  });

  it("filters condition, seller type, and both shipping boolean values", async () => {
    const good = await provider.search(query({ condition: "good" }));
    const commercial = await provider.search(query({ sellerType: "commercial" }));
    const shippingFalse = await provider.search(query({ shipping: false }));
    const shippingTrue = await provider.search(query({ shipping: true }));
    expect(good.listings.every((listing) => listing.condition === "good")).toBe(true);
    expect(commercial.listings.every((listing) => listing.seller?.type === "commercial")).toBe(true);
    expect(shippingFalse.listings.length).toBeGreaterThan(0);
    expect(shippingFalse.listings.every((listing) => listing.shipping === false)).toBe(true);
    expect(shippingTrue.listings.every((listing) => listing.shipping === true)).toBe(true);
  });

  it("applies combined filters before sorting and pagination", async () => {
    const result = await provider.search(
      query({ category: "electronics", maxPrice: 1000, shipping: true, sort: "price_asc", limit: 5 })
    );
    expect(result.listings.length).toBeLessThanOrEqual(5);
    expect(
      result.listings.every(
        (listing) =>
          listing.category?.id.startsWith("electronics") &&
          listing.price.amount !== null &&
          listing.price.amount <= 1000 &&
          listing.shipping === true
      )
    ).toBe(true);
  });

  it("sorts dates newest first and leaves unknown dates last", async () => {
    const first = await provider.search(query({ sort: "newest", limit: 50, page: 1 }));
    const second = await provider.search(query({ sort: "newest", limit: 50, page: 2 }));
    const listings = [...first.listings, ...second.listings];
    const knownDates = listings
      .map((listing) => listing.created_at)
      .filter((date): date is string => date !== null);
    expect(knownDates).toEqual([...knownDates].sort((left, right) => right.localeCompare(left)));
    expect(listings.slice(-1)[0]?.created_at).toBeNull();
    const unknownDateIds = listings.filter((listing) => listing.created_at === null).map((listing) => listing.id);
    expect(unknownDateIds).toEqual([...unknownDateIds].sort());
  });

  it("sorts prices in both directions and keeps unknown prices last", async () => {
    const ascendingFirst = await provider.search(query({ sort: "price_asc", limit: 50, page: 1 }));
    const ascendingSecond = await provider.search(query({ sort: "price_asc", limit: 50, page: 2 }));
    const descendingFirst = await provider.search(query({ sort: "price_desc", limit: 50, page: 1 }));
    const descendingSecond = await provider.search(query({ sort: "price_desc", limit: 50, page: 2 }));
    const ascending = [...ascendingFirst.listings, ...ascendingSecond.listings];
    const descending = [...descendingFirst.listings, ...descendingSecond.listings];
    const ascAmounts = ascending
      .map((listing) => listing.price.amount)
      .filter((amount): amount is number => amount !== null);
    const descAmounts = descending
      .map((listing) => listing.price.amount)
      .filter((amount): amount is number => amount !== null);
    expect(ascAmounts).toEqual([...ascAmounts].sort((left, right) => left - right));
    expect(descAmounts).toEqual([...descAmounts].sort((left, right) => right - left));
    expect(ascending.at(-1)?.price.amount).toBeNull();
    expect(descending.at(-1)?.price.amount).toBeNull();
    const zeroPriceIds = ascending.filter((listing) => listing.price.amount === 0).map((listing) => listing.id);
    expect(zeroPriceIds).toEqual([...zeroPriceIds].sort());
  });

  it("uses listing IDs as stable secondary sort keys", async () => {
    const first = await provider.search(query({ sort: "price_asc", limit: 50 }));
    const again = await provider.search(query({ sort: "price_asc", limit: 50 }));
    expect(first.listings.map((listing) => listing.id)).toEqual(again.listings.map((listing) => listing.id));
  });

  it("paginates without duplicates and reports the next page accurately", async () => {
    const first = await provider.search(query({ page: 1, limit: 50 }));
    const second = await provider.search(query({ page: 2, limit: 50 }));
    const third = await provider.search(query({ page: 3, limit: 50 }));
    const ids = [...first.listings, ...second.listings].map((listing) => listing.id);
    expect(first.hasNext).toBe(true);
    expect(second.hasNext).toBe(false);
    expect(third.listings).toHaveLength(0);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(mockListings.length);
  });

  it("returns null for an unknown listing ID", async () => {
    await expect(provider.getById("unknown")).resolves.toBeNull();
    await expect(provider.getById("mock-001")).resolves.toMatchObject({ id: "mock-001" });
  });
});

describe("client search option validation", () => {
  it("defaults pagination and sorting and preserves shipping=false", () => {
    expect(query()).toMatchObject({ page: 1, limit: 20, sort: "newest" });
    expect(query({ shipping: false }).shipping).toBe(false);
    expect(query({ shipping: true }).shipping).toBe(true);
  });

  it.each([
    { limit: 0 },
    { limit: 51 },
    { page: 0 },
    { page: 10001, limit: 50 },
    { minPrice: -1 },
    { maxPrice: 1.001 },
    { minPrice: 700, maxPrice: 600 },
    { shipping: "yes" },
    { sort: "random" },
    { unknown: "value" }
  ])("rejects invalid search options %#", (input) => {
    expect(() => listingSearchOptionsSchema.parse(input)).toThrow();
  });

  it("enforces cent precision and free/on-request price rules", () => {
    const basePrice = { amount: 10, currency: "EUR" as const, type: "fixed" as const };
    expect(listingPriceSchema.parse(basePrice).amount).toBe(10);
    expect(() => listingPriceSchema.parse({ ...basePrice, amount: 10.123 })).toThrow();
    expect(() => listingPriceSchema.parse({ amount: 5, currency: "EUR", type: "free" })).toThrow();
    expect(() => listingPriceSchema.parse({ amount: 5, currency: "EUR", type: "on_request" })).toThrow();
    expect(listingPriceSchema.parse({ amount: null, currency: "EUR", type: "on_request" }).amount).toBeNull();
  });
});

describe("KleinanzeigenClient", () => {
  afterEach(() => vi.useRealTimers());

  it("requires a valid explicitly selected provider and valid timeout", () => {
    expect(() => Reflect.construct(KleinanzeigenClient, [{}])).toThrow(/provider/i);
    expect(() => new KleinanzeigenClient({ provider, timeout: 0 })).toThrow(/timeout/i);
    expect(() =>
      Reflect.construct(KleinanzeigenClient, [{ provider, unknownOption: true }])
    ).toThrow(/unknown client options/i);
    const invalidSourceProvider: ListingProvider = {
      source: "",
      async search(options): Promise<ProviderSearchResult> {
        return { listings: [], page: options.page, limit: options.limit, hasNext: false };
      },
      async getById(): Promise<null> {
        return null;
      }
    };
    expect(() =>
      new KleinanzeigenClient({ provider: invalidSourceProvider })
    ).toThrow(/source/i);
  });

  it("returns typed listings, pagination, and mock provenance", async () => {
    const client = clientWith();
    const results = await client.search({ query: "iPhone 15 Pro", maxPrice: 600, shipping: true, limit: 20 });
    expect(results).toMatchObject({
      listings: [{ id: "mock-001" }],
      pagination: { page: 1, limit: 20, hasNext: false },
      source: "mock"
    });
  });

  it("returns listing details with provenance and null when missing", async () => {
    const client = clientWith();
    await expect(client.getListing("mock-001")).resolves.toMatchObject({
      listing: { id: "mock-001" },
      source: "mock"
    });
    await expect(client.getListing("missing")).resolves.toBeNull();
  });

  it("rejects unsupported and invalid client filters", async () => {
    const client = clientWith();
    await expect(Reflect.apply(client.search, client, [{ radius: 5 }])).rejects.toBeInstanceOf(
      UnsupportedFilterError
    );
    await expect(client.search({ minPrice: 800, maxPrice: 300 })).rejects.toBeInstanceOf(ValidationError);
  });

  it("supports custom providers and independent client instances", async () => {
    const listing = mockListings[0];
    if (!listing) throw new Error("Expected mock fixture.");
    const custom: ListingProvider = {
      source: "authorized-test-provider",
      async search(options): Promise<ProviderSearchResult> {
        return {
          listings: options.query ? [listing] : [],
          page: options.page,
          limit: options.limit,
          hasNext: false
        };
      },
      async getById(id): Promise<Listing | null> {
        return id === listing.id ? listing : null;
      }
    };
    const first = clientWith(custom);
    const second = clientWith(provider);
    const [customResult, mockResult] = await Promise.all([first.search({ query: "test" }), second.search({})]);
    expect(customResult.source).toBe("authorized-test-provider");
    expect(mockResult.source).toBe("mock");
    expect(first.source).not.toBe(second.source);
  });

  it("maps provider failures to a safe typed library error", async () => {
    const failingProvider: ListingProvider = {
      source: "failing",
      async search(): Promise<ProviderSearchResult> {
        throw new Error("sensitive provider response");
      },
      async getById(): Promise<null> {
        return null;
      }
    };
    await expect(clientWith(failingProvider).search({})).rejects.toMatchObject({
      name: "ProviderError",
      message: "The listing provider could not complete the request."
    });
  });

  it("rejects provider results that violate the requested pagination", async () => {
    const invalidProvider: ListingProvider = {
      source: "invalid-pagination",
      async search(options): Promise<ProviderSearchResult> {
        return {
          listings: [],
          page: options.page + 1,
          limit: options.limit,
          hasNext: false
        };
      },
      async getById(): Promise<null> {
        return null;
      }
    };
    await expect(clientWith(invalidProvider).search({})).rejects.toBeInstanceOf(ProviderError);
  });

  it("enforces operation timeouts and aborts the provider signal", async () => {
    vi.useFakeTimers();
    let providerAborted = false;
    const hangingProvider: ListingProvider = {
      source: "hanging",
      search(_options, signal): Promise<ProviderSearchResult> {
        return new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => {
            providerAborted = true;
            reject(new Error("aborted"));
          }, { once: true });
        });
      },
      async getById(): Promise<null> {
        return null;
      }
    };
    const request = clientWith(hangingProvider, 100).search({});
    const assertion = expect(request).rejects.toBeInstanceOf(ProviderTimeoutError);
    await vi.advanceTimersByTimeAsync(100);
    await assertion;
    expect(providerAborted).toBe(true);
  });

  it("propagates caller cancellation to the provider", async () => {
    const controller = new AbortController();
    const hangingProvider: ListingProvider = {
      source: "cancellable",
      search(_options, signal): Promise<ProviderSearchResult> {
        return new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
        });
      },
      async getById(): Promise<null> {
        return null;
      }
    };
    const request = clientWith(hangingProvider).search({}, controller.signal);
    await Promise.resolve();
    controller.abort();
    await expect(request).rejects.toMatchObject({ name: "AbortError" });
  });
});
