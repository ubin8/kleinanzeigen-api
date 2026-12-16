import type { Listing } from "../schemas/listing.schema.js";

export type ListingSource = string;

export interface Pagination {
  readonly page: number;
  readonly limit: number;
  readonly hasNext: boolean;
}

export interface ListingSearchResult {
  readonly listings: readonly Listing[];
  readonly pagination: Pagination;
  readonly source: ListingSource;
}

export interface ListingDetails {
  readonly listing: Listing;
  readonly source: ListingSource;
}
