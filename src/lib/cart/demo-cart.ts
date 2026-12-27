import { z } from "zod";
import type { Currency } from "@/config/options";
import { designFromParams, designToParams } from "@/lib/design";
import { priceDesign } from "@/lib/pricing";
import type { CartBackend, StoredCart } from "./cart";

/** The whole cart lives in one cookie, and browsers drop cookies above 4096 bytes. */
export const DEMO_CART_LIMIT = 6;

/** The id of a ring, and its design written as in a shared link. */
const ringsSchema = z.array(z.tuple([z.string().max(8), z.string()])).max(DEMO_CART_LIMIT);
type Rings = z.infer<typeof ringsSchema>;

function parse(key: string | undefined): Rings {
  try {
    return ringsSchema.parse(JSON.parse(key ?? "[]"));
  } catch {
    return [];
  }
}

function store(rings: Rings, currency: Currency): StoredCart {
  const priced = rings.map(([id, link]) => {
    const design = designFromParams(new URLSearchParams(link));
    return { id, design, price: priceDesign(design, currency).total };
  });
  const total = priced.reduce((sum, { price }) => sum + price, 0);
  return { key: JSON.stringify(rings), cart: { rings: priced, total, currency } };
}

/** A cart without a shop behind it. Used until Shopify is connected. */
export const demoCart: CartBackend = {
  read: async (key, currency) => store(parse(key), currency),
  add: async (key, design, currency) => {
    const rings = parse(key);
    if (rings.length >= DEMO_CART_LIMIT) return "full";
    const id = crypto.randomUUID().slice(0, 8);
    return store([[id, designToParams(design).toString()], ...rings], currency);
  },
  remove: async (key, ringId, currency) =>
    store(
      parse(key).filter(([id]) => id !== ringId),
      currency,
    ),
};
