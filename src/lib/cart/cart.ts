import type { Currency } from "@/config/options";
import type { Design } from "@/lib/design";

export type CartRing = { id: string; design: Design; price: number };

export type Cart = {
  rings: CartRing[];
  total: number;
  /** The currency of the amounts above, as an ISO code. */
  currency: string;
  /** Missing in the demo cart. */
  checkoutUrl?: string;
};

/** The key goes into the visitor's cookie and is enough to find the cart again. */
export type StoredCart = { key: string; cart: Cart };

export type CartBackend = {
  /** Undefined when the cart is gone, for example after the order. */
  read: (key: string, currency: Currency) => Promise<StoredCart | undefined>;
  add: (
    key: string | undefined,
    design: Design,
    currency: Currency,
    /** What the customer and the workshop read about this ring. */
    details: Record<string, string>,
  ) => Promise<StoredCart | "full">;
  remove: (key: string, ringId: string, currency: Currency) => Promise<StoredCart | undefined>;
};

export type CartResult = { cart: Cart } | { problem: "full" | "failed" };

export const EMPTY_CART: Cart = { rings: [], total: 0, currency: "EUR" };
