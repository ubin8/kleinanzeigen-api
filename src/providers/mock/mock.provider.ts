import type { Listing, NormalizedListingSearchOptions } from "../../schemas/listing.schema.js";
import type { ListingProvider, ProviderSearchResult } from "../provider.interface.js";
import { mockListings } from "./mock.data.js";

function normalized(value: string | null | undefined): string {
  return value?.toLocaleLowerCase("de-DE") ?? "";
}

function amountInCents(amount: number): bigint {
  const [coefficient, exponentText] = amount.toString().toLowerCase().split("e");
  const exponent = exponentText === undefined ? 0 : Number(exponentText);
  const [whole = "0", fraction = ""] = (coefficient ?? "0").split(".");
  const digits = `${whole}${fraction}`;
  const decimalPosition = whole.length + exponent;
  const integer =
    decimalPosition <= 0
      ? "0"
      : decimalPosition >= digits.length
        ? `${digits}${"0".repeat(decimalPosition - digits.length)}`
        : digits.slice(0, decimalPosition);
  const decimal =
    decimalPosition <= 0
      ? `${"0".repeat(-decimalPosition)}${digits}`
      : decimalPosition >= digits.length
        ? ""
        : digits.slice(decimalPosition);
  return BigInt(integer || "0") * 100n + BigInt(`${decimal}00`.slice(0, 2) || "0");
}

function matchesSearch(listing: Listing, query: NormalizedListingSearchOptions): boolean {
  if (query.query) {
    const text = `${listing.title} ${listing.description ?? ""}`.toLocaleLowerCase("de-DE");
    if (!text.includes(query.query.toLocaleLowerCase("de-DE"))) return false;
  }

  if (query.category) {
    const category = `${listing.category?.id ?? ""} ${listing.category?.name ?? ""}`;
    if (!normalized(category).includes(normalized(query.category))) return false;
  }

  if (query.location) {
    const location = listing.location;
    const text = `${location?.city ?? ""} ${location?.postal_code ?? ""} ${location?.state ?? ""}`;
    if (!normalized(text).includes(normalized(query.location))) return false;
  }

  if (query.minPrice !== undefined) {
    if (listing.price.amount === null || amountInCents(listing.price.amount) < amountInCents(query.minPrice)) {
      return false;
    }
  }
  if (query.maxPrice !== undefined) {
    if (listing.price.amount === null || amountInCents(listing.price.amount) > amountInCents(query.maxPrice)) {
      return false;
    }
  }
  if (query.priceType !== undefined && listing.price.type !== query.priceType) return false;
  if (query.condition !== undefined && listing.condition !== query.condition) return false;
  if (query.sellerType !== undefined && listing.seller?.type !== query.sellerType) return false;
  if (query.shipping !== undefined && listing.shipping !== query.shipping) return false;
  return true;
}

function compareId(left: Listing, right: Listing): number {
  return left.id.localeCompare(right.id);
}

function comparePrice(left: Listing, right: Listing, descending: boolean): number {
  const leftAmount = left.price.amount;
  const rightAmount = right.price.amount;
  if (leftAmount === null && rightAmount !== null) return 1;
  if (rightAmount === null && leftAmount !== null) return -1;
  if (leftAmount === null || rightAmount === null) return compareId(left, right);
  const difference = amountInCents(leftAmount) - amountInCents(rightAmount);
  const comparison = difference < 0n ? -1 : difference > 0n ? 1 : 0;
  return (descending ? -comparison : comparison) || compareId(left, right);
}

function compareDateNewest(left: Listing, right: Listing): number {
  const leftDate = left.created_at;
  const rightDate = right.created_at;
  if (leftDate === null && rightDate !== null) return 1;
  if (rightDate === null && leftDate !== null) return -1;
  if (leftDate === null || rightDate === null) return compareId(left, right);
  return rightDate.localeCompare(leftDate) || compareId(left, right);
}

export class MockProvider implements ListingProvider {
  readonly source = "mock";

  async search(query: NormalizedListingSearchOptions, signal?: AbortSignal): Promise<ProviderSearchResult> {
    signal?.throwIfAborted();
    const filtered = mockListings.filter((listing) => matchesSearch(listing, query));

    if (query.sort === "price_asc") filtered.sort((left, right) => comparePrice(left, right, false));
    else if (query.sort === "price_desc") filtered.sort((left, right) => comparePrice(left, right, true));
    else filtered.sort(compareDateNewest);

    const offset = (query.page - 1) * query.limit;
    return {
      listings: filtered.slice(offset, offset + query.limit),
      page: query.page,
      limit: query.limit,
      hasNext: offset + query.limit < filtered.length
    };
  }

  async getById(id: string, signal?: AbortSignal): Promise<Listing | null> {
    signal?.throwIfAborted();
    return mockListings.find((listing) => listing.id === id) ?? null;
  }
}
