import {
  KleinanzeigenClient,
  type Listing,
  type ListingProvider,
  type NormalizedListingSearchOptions,
  type ProviderSearchResult
} from "kleinanzeigen-api";

const localFixture: Listing = {
  id: "local-001",
  title: "Illustrative custom-provider listing",
  description: null,
  price: { amount: 25, currency: "EUR", type: "fixed" },
  location: { city: null, postal_code: null, state: null },
  category: { id: "example", name: "Example" },
  seller: { type: null },
  condition: null,
  shipping: null,
  images: null,
  url: null,
  created_at: null
};

const provider: ListingProvider = {
  source: "local-example",
  async search(
    options: NormalizedListingSearchOptions,
    signal?: AbortSignal
  ): Promise<ProviderSearchResult> {
    signal?.throwIfAborted();
    const matchesText =
      options.query === undefined ||
      localFixture.title.toLocaleLowerCase("de-DE").includes(options.query.toLocaleLowerCase("de-DE"));
    const matchesCategory =
      options.category === undefined ||
      localFixture.category?.id.includes(options.category) === true ||
      localFixture.category?.name.toLocaleLowerCase("de-DE").includes(options.category.toLocaleLowerCase("de-DE")) === true;
    const locationQuery = options.location?.toLocaleLowerCase("de-DE");
    const matchesLocation =
      locationQuery === undefined ||
      [localFixture.location?.city, localFixture.location?.postal_code, localFixture.location?.state]
        .some((value) => value?.toLocaleLowerCase("de-DE").includes(locationQuery) === true);
    const amount = localFixture.price.amount;
    const matchesPrice =
      (options.minPrice === undefined || (amount !== null && amount >= options.minPrice)) &&
      (options.maxPrice === undefined || (amount !== null && amount <= options.maxPrice));
    const matchesType = options.priceType === undefined || localFixture.price.type === options.priceType;
    const matchesCondition = options.condition === undefined || localFixture.condition === options.condition;
    const matchesSeller = options.sellerType === undefined || localFixture.seller?.type === options.sellerType;
    const matchesShipping = options.shipping === undefined || localFixture.shipping === options.shipping;
    const filtered =
      matchesText &&
      matchesCategory &&
      matchesLocation &&
      matchesPrice &&
      matchesType &&
      matchesCondition &&
      matchesSeller &&
      matchesShipping
        ? [localFixture]
        : [];
    const offset = (options.page - 1) * options.limit;
    const listings = filtered.slice(offset, offset + options.limit);
    return {
      listings,
      page: options.page,
      limit: options.limit,
      hasNext: offset + options.limit < filtered.length
    };
  },
  async getById(id: string, signal?: AbortSignal): Promise<Listing | null> {
    signal?.throwIfAborted();
    return id === localFixture.id ? localFixture : null;
  }
};

const client = new KleinanzeigenClient({ provider });
const result = await client.search({ query: "illustrative" });
console.log({ source: result.source, listings: result.listings });
