import { z } from "zod/v4";
import { ClientConfigurationError } from "../errors/errors.js";
import type { ListingSearchOptions } from "../schemas/listing.schema.js";
import { ListingService } from "../services/listing.service.js";
import type { ListingProvider } from "../providers/provider.interface.js";
import type {
  ListingDetails,
  ListingSearchResult,
  ListingSource
} from "../types/client.js";

export interface KleinanzeigenClientOptions {
  readonly provider: ListingProvider;
  readonly timeout?: number;
}

const clientOptionsSchema = z.object({
  timeout: z.number().int().min(100).max(30000).default(10000)
}).strict();

const sourceSchema = z.string().min(1).max(100).refine((value) => value === value.trim());

export class KleinanzeigenClient {
  readonly source: ListingSource;
  private readonly service: ListingService;

  constructor(options: KleinanzeigenClientOptions) {
    if (
      typeof options !== "object" ||
      options === null ||
      typeof options.provider !== "object" ||
      options.provider === null ||
      typeof options.provider.search !== "function" ||
      typeof options.provider.getById !== "function"
    ) {
      throw new ClientConfigurationError("A valid ListingProvider must be selected explicitly.");
    }
    const unknownOptions = Object.keys(options).filter((key) => key !== "provider" && key !== "timeout");
    if (unknownOptions.length > 0) {
      throw new ClientConfigurationError(`Unknown client options: ${unknownOptions.join(", ")}.`);
    }

    const parsed = clientOptionsSchema.safeParse({ timeout: options.timeout });
    if (!parsed.success) {
      throw new ClientConfigurationError("timeout must be an integer between 100 and 30000 milliseconds.");
    }
    const source = sourceSchema.safeParse(options.provider.source);
    if (!source.success) {
      throw new ClientConfigurationError("The selected provider must expose a non-empty source name.");
    }

    this.source = source.data;
    this.service = new ListingService(options.provider, parsed.data.timeout, this.source);
  }

  search(options: ListingSearchOptions, signal?: AbortSignal): Promise<ListingSearchResult> {
    return this.service.search(options, signal);
  }

  getListing(id: string, signal?: AbortSignal): Promise<ListingDetails | null> {
    return this.service.getListing(id, signal);
  }
}
