import type { Listing, NormalizedListingSearchOptions } from "../schemas/listing.schema.js";

export interface ProviderSearchResult {
  readonly listings: readonly Listing[];
  readonly page: number;
  readonly limit: number;
  readonly hasNext: boolean;
}

export interface ListingProvider {
  readonly source: string;
  search(query: NormalizedListingSearchOptions, signal?: AbortSignal): Promise<ProviderSearchResult>;
  getById(id: string, signal?: AbortSignal): Promise<Listing | null>;
}
