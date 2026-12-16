import { z } from "zod/v4";
import {
  conditionSchema,
  listingSchema,
  priceTypeSchema,
  sellerTypeSchema,
  type ListingSearchOptions
} from "kleinanzeigen-api";

const priceQuerySchema = z
  .string()
  .max(16)
  .regex(/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/, "must be a nonnegative amount with at most two decimals")
  .transform(Number);

const integerQuerySchema = (minimum: number, maximum: number, fallback: number) =>
  z
    .string()
    .max(9)
    .regex(/^\d+$/, "must be an integer")
    .default(String(fallback))
    .transform(Number)
    .pipe(z.number().int().min(minimum).max(maximum));

export const listingSearchQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(120).optional().describe("Case-insensitive title and description match."),
    category: z.string().trim().min(1).max(100).optional().describe("Match a category ID or name."),
    location: z.string().trim().min(1).max(100).optional().describe("Match a city, postal code, or state."),
    min_price: priceQuerySchema.optional().describe("Minimum EUR amount, inclusive, with at most two decimals."),
    max_price: priceQuerySchema.optional().describe("Maximum EUR amount, inclusive, with at most two decimals."),
    price_type: priceTypeSchema.optional().describe("Filter by the listing's price type."),
    condition: conditionSchema.optional().describe("Filter by listing condition."),
    seller_type: sellerTypeSchema.optional().describe("Filter by seller type."),
    shipping: z.enum(["true", "false"]).transform((value) => value === "true").optional()
      .describe("Only include listings with the requested shipping value."),
    sort: z.enum(["newest", "price_asc", "price_desc"]).default("newest").describe("Result ordering."),
    page: integerQuerySchema(1, 10001, 1).describe("One-based page; computed offset may not exceed 10,000."),
    limit: integerQuerySchema(1, 50, 20).describe("Page size from 1 to 50.")
  })
  .strict()
  .superRefine((query, context) => {
    if (query.min_price !== undefined && query.max_price !== undefined && query.min_price > query.max_price) {
      context.addIssue({
        code: "custom",
        path: ["min_price"],
        message: "must be less than or equal to max_price"
      });
    }
    if ((query.page - 1) * query.limit > 10000) {
      context.addIssue({
        code: "custom",
        path: ["page"],
        message: "pagination offset must not exceed 10000"
      });
    }
  })
  .meta({
    examples: [{ q: "iphone", max_price: "600", shipping: "true", sort: "price_asc" }]
  });

export function toClientSearchOptions(query: z.output<typeof listingSearchQuerySchema>): ListingSearchOptions {
  return {
    ...(query.q !== undefined ? { query: query.q } : {}),
    ...(query.category !== undefined ? { category: query.category } : {}),
    ...(query.location !== undefined ? { location: query.location } : {}),
    ...(query.min_price !== undefined ? { minPrice: query.min_price } : {}),
    ...(query.max_price !== undefined ? { maxPrice: query.max_price } : {}),
    ...(query.price_type !== undefined ? { priceType: query.price_type } : {}),
    ...(query.condition !== undefined ? { condition: query.condition } : {}),
    ...(query.seller_type !== undefined ? { sellerType: query.seller_type } : {}),
    ...(query.shipping !== undefined ? { shipping: query.shipping } : {}),
    sort: query.sort,
    page: query.page,
    limit: query.limit
  };
}

export const listingParamsSchema = z.object({ id: z.string().min(1).max(128) }).strict();

export const listingSearchResponseSchema = z.object({
  success: z.literal(true),
  data: z.array(listingSchema),
  pagination: z.object({
    page: z.number().int().positive(),
    limit: z.number().int().min(1).max(50),
    has_next: z.boolean()
  }),
  meta: z.object({ source: z.string().min(1).max(100) })
}).meta({
  examples: [{
    success: true,
    data: [{
      id: "mock-001",
      title: "iPhone 15 Pro 128GB",
      description: "Synthetic example fixture.",
      price: { amount: 550, currency: "EUR", type: "negotiable" },
      location: { city: "Frankfurt am Main", postal_code: "60311", state: "Hessen" },
      category: { id: "electronics-phones", name: "Handy & Telefon" },
      seller: { type: "private" },
      condition: "very_good",
      shipping: true,
      images: [],
      url: null,
      created_at: "2026-01-01T10:00:00.000Z"
    }],
    pagination: { page: 1, limit: 20, has_next: false },
    meta: { source: "mock" }
  }]
});

export const listingResponseSchema = z.object({
  success: z.literal(true),
  data: listingSchema,
  meta: z.object({ source: z.string().min(1).max(100) })
});

export const healthResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    status: z.literal("ok"),
    version: z.literal("0.2.0"),
    provider: z.string().min(1).max(100)
  })
}).meta({
  examples: [{ success: true, data: { status: "ok", version: "0.2.0", provider: "mock" } }]
});

export const apiErrorCodes = [
  "VALIDATION_ERROR",
  "FILTER_NOT_SUPPORTED",
  "UNAUTHORIZED",
  "LISTING_NOT_FOUND",
  "ROUTE_NOT_FOUND",
  "RATE_LIMIT_EXCEEDED",
  "INTERNAL_SERVER_ERROR",
  "PROVIDER_ERROR",
  "PROVIDER_UNAVAILABLE",
  "PROVIDER_TIMEOUT"
] as const;

export type ApiErrorCode = (typeof apiErrorCodes)[number];
export interface FieldError {
  readonly field: string;
  readonly message: string;
}

export const errorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.enum(apiErrorCodes),
    message: z.string(),
    details: z.array(z.object({ field: z.string(), message: z.string() })).optional()
  })
}).meta({
  examples: [{
    success: false,
    error: { code: "VALIDATION_ERROR", message: "Invalid request parameters." }
  }]
});
