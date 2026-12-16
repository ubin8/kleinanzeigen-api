import { z } from "zod/v4";
import {
  ProviderError,
  ProviderUnavailableError,
  ProviderTimeoutError,
  UnsupportedFilterError,
  ValidationError,
  type FieldError
} from "../errors/errors.js";
import { listingIdSchema, listingSchema, listingSearchOptionsSchema } from "../schemas/listing.schema.js";
import type {
  ListingSearchOptions,
  NormalizedListingSearchOptions
} from "../schemas/listing.schema.js";
import type { ListingProvider, ProviderSearchResult } from "../providers/provider.interface.js";
import type { ListingDetails, ListingSearchResult } from "../types/client.js";

const providerSearchResultSchema = z.object({
  listings: z.array(listingSchema),
  page: z.number().int().positive(),
  limit: z.number().int().min(1).max(50),
  hasNext: z.boolean()
});

function fieldErrors(issues: readonly z.ZodIssue[]): FieldError[] {
  return issues.map((issue) => ({
    field: issue.path.map(String).join(".") || "request",
    message: issue.message
  }));
}

function parseSearchOptions(options: ListingSearchOptions): NormalizedListingSearchOptions {
  if (typeof options === "object" && options !== null && "radius" in options) {
    throw new UnsupportedFilterError("radius");
  }
  const parsed = listingSearchOptionsSchema.safeParse(options);
  if (!parsed.success) {
    throw new ValidationError("The search options are invalid.", fieldErrors(parsed.error.issues));
  }
  return parsed.data;
}

export class ListingService {
  constructor(
    private readonly provider: ListingProvider,
    private readonly timeoutMs: number,
    private readonly source: string
  ) {}

  async search(options: ListingSearchOptions, signal?: AbortSignal): Promise<ListingSearchResult> {
    const query = parseSearchOptions(options);
    const result = await this.callProvider(
      (providerSignal) => this.provider.search(query, providerSignal),
      signal
    );
    const parsed = this.validateSearchResult(result, query);
    return {
      listings: parsed.listings,
      pagination: { page: parsed.page, limit: parsed.limit, hasNext: parsed.hasNext },
      source: this.source
    };
  }

  async getListing(id: string, signal?: AbortSignal): Promise<ListingDetails | null> {
    const parsedId = listingIdSchema.safeParse(id);
    if (!parsedId.success) {
      throw new ValidationError("The listing ID is invalid.", fieldErrors(parsedId.error.issues));
    }

    const listing = await this.callProvider(
      (providerSignal) => this.provider.getById(parsedId.data, providerSignal),
      signal
    );
    if (listing === null) return null;

    try {
      return { listing: listingSchema.parse(listing), source: this.source };
    } catch (error) {
      if (error instanceof z.ZodError) throw new ProviderError();
      throw error;
    }
  }

  private validateSearchResult(
    result: ProviderSearchResult,
    query: NormalizedListingSearchOptions
  ): ProviderSearchResult {
    try {
      const parsed = providerSearchResultSchema.parse(result);
      if (
        parsed.page !== query.page ||
        parsed.limit !== query.limit ||
        parsed.listings.length > query.limit
      ) {
        throw new ProviderError();
      }
      return parsed;
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      throw new ProviderError();
    }
  }

  private async callProvider<T>(
    operation: (signal: AbortSignal) => Promise<T>,
    clientSignal?: AbortSignal
  ): Promise<T> {
    if (clientSignal?.aborted) clientSignal.throwIfAborted();

    const controller = new AbortController();
    const abortFromClient = () => controller.abort(clientSignal?.reason);
    clientSignal?.addEventListener("abort", abortFromClient, { once: true });

    let timer: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;
    let rejectAbort: (reason?: unknown) => void = () => undefined;
    const aborted = clientSignal
      ? new Promise<never>((_resolve, reject) => {
          rejectAbort = reject;
        })
      : undefined;
    const onClientAbort = () => {
      abortFromClient();
      rejectAbort(clientSignal?.reason ?? new DOMException("The operation was aborted.", "AbortError"));
    };
    if (clientSignal?.aborted) onClientAbort();
    else clientSignal?.addEventListener("abort", onClientAbort, { once: true });

    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new ProviderTimeoutError());
      }, this.timeoutMs);
    });

    try {
      const request = Promise.resolve().then(() => operation(controller.signal));
      return aborted
        ? await Promise.race([request, timeout, aborted])
        : await Promise.race([request, timeout]);
    } catch (error) {
      if (clientSignal?.aborted) {
        throw clientSignal.reason ?? new DOMException("The operation was aborted.", "AbortError");
      }
      if (timedOut) throw new ProviderTimeoutError();
      if (
        error instanceof ProviderError ||
        error instanceof ProviderUnavailableError ||
        error instanceof ProviderTimeoutError
      ) {
        throw error;
      }
      throw new ProviderError();
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      clientSignal?.removeEventListener("abort", abortFromClient);
      clientSignal?.removeEventListener("abort", onClientAbort);
    }
  }
}
