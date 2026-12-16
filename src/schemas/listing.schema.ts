import { z } from "zod/v4";

export const priceTypeSchema = z.enum(["fixed", "negotiable", "free", "on_request"]);
export const conditionSchema = z.enum(["new", "like_new", "very_good", "good", "fair", "poor"]);
export const sellerTypeSchema = z.enum(["private", "commercial"]);

function hasCurrencyPrecision(amount: number): boolean {
  const [coefficient, exponentText] = amount.toString().toLowerCase().split("e");
  const exponent = exponentText === undefined ? 0 : Number(exponentText);
  const fractionLength = (coefficient?.split(".")[1] ?? "").length;
  return fractionLength - exponent <= 2;
}

export const listingPriceSchema = z
  .object({
    amount: z
      .number()
      .finite()
      .nonnegative()
      .refine(hasCurrencyPrecision, "must use at most two decimal places")
      .nullable(),
    currency: z.literal("EUR"),
    type: priceTypeSchema.nullable()
  })
  .superRefine((price, context) => {
    if (price.type === "free" && price.amount !== 0) {
      context.addIssue({ code: "custom", path: ["amount"], message: "free listings must have amount 0" });
    }
    if (price.type === "on_request" && price.amount !== null) {
      context.addIssue({ code: "custom", path: ["amount"], message: "on-request prices must have a null amount" });
    }
  });

export const listingLocationSchema = z.object({
  city: z.string().nullable(),
  postal_code: z.string().nullable(),
  state: z.string().nullable()
});

export const listingCategorySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1)
});

export const listingSellerSchema = z.object({ type: sellerTypeSchema.nullable() });

export const listingSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().nullable(),
  price: listingPriceSchema,
  location: listingLocationSchema.nullable(),
  category: listingCategorySchema.nullable(),
  seller: listingSellerSchema.nullable(),
  condition: conditionSchema.nullable(),
  shipping: z.boolean().nullable(),
  images: z.array(z.string()).nullable(),
  url: z.string().url().nullable(),
  created_at: z.string().regex(/Z$/).datetime().nullable()
});

const searchPriceSchema = z
  .number()
  .finite()
  .nonnegative()
  .refine(hasCurrencyPrecision, "must use at most two decimal places");

export const listingSearchOptionsSchema = z
  .object({
    query: z.string().trim().min(1).max(120).optional().describe("Case-insensitive title and description match."),
    category: z.string().trim().min(1).max(100).optional().describe("Match a category ID or name."),
    location: z.string().trim().min(1).max(100).optional().describe("Match a city, postal code, or state."),
    minPrice: searchPriceSchema.optional().describe("Minimum EUR amount, inclusive, to cent precision."),
    maxPrice: searchPriceSchema.optional().describe("Maximum EUR amount, inclusive, to cent precision."),
    priceType: priceTypeSchema.optional().describe("Filter by the listing's price type."),
    condition: conditionSchema.optional().describe("Filter by listing condition."),
    sellerType: sellerTypeSchema.optional().describe("Filter by seller type."),
    shipping: z.boolean().optional().describe("Only include listings with the requested shipping value."),
    sort: z.enum(["newest", "price_asc", "price_desc"]).default("newest").describe("Result ordering."),
    page: z.number().int().min(1).max(10001).default(1).describe("One-based page; computed offset may not exceed 10,000."),
    limit: z.number().int().min(1).max(50).default(20).describe("Page size from 1 to 50.")
  })
  .strict()
  .superRefine((options, context) => {
    if (options.minPrice !== undefined && options.maxPrice !== undefined && options.minPrice > options.maxPrice) {
      context.addIssue({
        code: "custom",
        path: ["minPrice"],
        message: "must be less than or equal to maxPrice"
      });
    }
    if ((options.page - 1) * options.limit > 10000) {
      context.addIssue({
        code: "custom",
        path: ["page"],
        message: "pagination offset must not exceed 10000"
      });
    }
  });

export const listingIdSchema = z.string().min(1).max(128);

export type PriceType = z.infer<typeof priceTypeSchema>;
export type SellerType = z.infer<typeof sellerTypeSchema>;
export type ListingCondition = z.infer<typeof conditionSchema>;
export type ListingPrice = z.infer<typeof listingPriceSchema>;
export type ListingLocation = z.infer<typeof listingLocationSchema>;
export type ListingCategory = z.infer<typeof listingCategorySchema>;
export type ListingSeller = z.infer<typeof listingSellerSchema>;
export type Listing = z.infer<typeof listingSchema>;
export type ListingSearchOptions = z.input<typeof listingSearchOptionsSchema>;
export type NormalizedListingSearchOptions = z.output<typeof listingSearchOptionsSchema>;
