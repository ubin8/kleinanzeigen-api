import type { Listing } from "../../schemas/listing.schema.js";

const categories = [
  { id: "electronics-phones", name: "Handy & Telefon" },
  { id: "electronics-computers", name: "Computer & Zubehör" },
  { id: "home-furniture", name: "Möbel & Wohnen" },
  { id: "home-garden", name: "Garten & Pflanzen" },
  { id: "fashion-clothing", name: "Kleidung & Accessoires" },
  { id: "family-toys", name: "Spielzeug" },
  { id: "sports-bikes", name: "Fahrräder & Zubehör" },
  { id: "vehicles-parts", name: "Autoteile & Reifen" }
] as const;

const products = [
  { title: "iPhone 15 Pro 128GB", category: 0 },
  { title: "Samsung Galaxy S24 256GB", category: 0 },
  { title: "Google Pixel 8", category: 0 },
  { title: "ThinkPad X1 Carbon", category: 1 },
  { title: "MacBook Air M2", category: 1 },
  { title: "Dell UltraSharp Monitor", category: 1 },
  { title: "Oak dining table", category: 2 },
  { title: "Two-seat sofa", category: 2 },
  { title: "Balcony herb planter", category: 3 },
  { title: "Rain jacket size M", category: 4 },
  { title: "Wooden building blocks", category: 5 },
  { title: "City bicycle 28 inch", category: 6 },
  { title: "Winter tire set", category: 7 },
  { title: "Desk lamp", category: 2 },
  { title: "Wireless headphones", category: 0 },
  { title: "Children's balance bike", category: 5 },
  { title: "Camping sleeping bag", category: 3 },
  { title: "Mechanical keyboard", category: 1 }
] as const;

const locations = [
  { city: "Frankfurt am Main", postal_code: "60311", state: "Hessen" },
  { city: "Berlin", postal_code: "10115", state: "Berlin" },
  { city: "München", postal_code: "80331", state: "Bayern" },
  { city: "Hamburg", postal_code: "20095", state: "Hamburg" },
  { city: "Köln", postal_code: "50667", state: "Nordrhein-Westfalen" },
  { city: "Leipzig", postal_code: "04109", state: "Sachsen" },
  { city: "Stuttgart", postal_code: "70173", state: "Baden-Württemberg" },
  { city: "Dresden", postal_code: "01067", state: "Sachsen" },
  { city: "Bremen", postal_code: "28195", state: "Bremen" },
  { city: "Hannover", postal_code: "30159", state: "Niedersachsen" }
] as const;

const conditions = ["new", "like_new", "very_good", "good", "fair", "poor"] as const;
const fixtureCount = 72;
const dayMs = 24 * 60 * 60 * 1000;
const firstDate = Date.UTC(2026, 0, 1, 10, 0, 0);

function fixtureItem<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error("Mock fixture lists must not be empty.");
  return item;
}

function fixturePrice(index: number): Listing["price"] {
  if (index === 0) return { amount: 550, currency: "EUR", type: "negotiable" };
  if (index % 19 === 0) return { amount: null, currency: "EUR", type: null };
  if (index % 15 === 0) return { amount: null, currency: "EUR", type: "on_request" };
  if (index % 11 === 0) return { amount: 0, currency: "EUR", type: "free" };
  return {
    amount: 25 + ((index * 47) % 1775),
    currency: "EUR",
    type: index % 3 === 0 ? "negotiable" : "fixed"
  };
}

function makeFixture(index: number): Listing {
  const product = fixtureItem(products, index % products.length);
  const category = fixtureItem(categories, product.category);
  const listingCategory = index !== 0 && index % 31 === 0 ? null : category;
  const location = fixtureItem(locations, index % locations.length);
  const condition =
    index === 0 ? "very_good" : index % 17 === 0 ? null : fixtureItem(conditions, index % conditions.length);
  const seller: Listing["seller"] =
    index === 0
      ? { type: "private" }
      : index % 13 === 0
      ? null
      : { type: index % 12 === 0 ? null : index % 2 === 0 ? "private" : "commercial" };

  return {
    id: `mock-${String(index + 1).padStart(3, "0")}`,
    title: index === 0 ? product.title : `${product.title}${index >= products.length ? ` demo ${index + 1}` : ""}`,
    description:
      index === 0
        ? "Synthetic example fixture."
        : index % 10 === 0
        ? null
        : `Synthetic example ${index + 1}: carefully maintained and ready for a new home.`,
    price: fixturePrice(index),
    location: index !== 0 && index % 14 === 0 ? null : location,
    category: listingCategory,
    seller,
    condition,
    shipping: index === 0 ? true : index % 9 === 0 ? null : index % 2 === 0,
    images: index === 0 ? [] : index % 8 === 0 ? null : [],
    url: null,
    created_at:
      index % 23 === 0 && index !== 0 ? null : new Date(firstDate + index * dayMs).toISOString()
  };
}

export const mockListings: readonly Listing[] = Object.freeze(
  Array.from({ length: fixtureCount }, (_, index) => makeFixture(index))
);
