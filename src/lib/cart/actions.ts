"use server";

import { hasLocale } from "next-intl";
import { getFormatter, getTranslations } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { CURRENCIES } from "@/config/options";
import { routing } from "@/i18n/routing";
import { type Design, designSchema, usRingSize } from "@/lib/design";
import { type CartBackend, type CartResult, EMPTY_CART, type StoredCart } from "./cart";
import { demoCart } from "./demo-cart";
import { shopifyCart } from "./shopify-cart";

const TWO_WEEKS = 60 * 60 * 24 * 14;

const currencySchema = z.enum(CURRENCIES);
const localeSchema = z.custom<(typeof routing.locales)[number]>((value) =>
  hasLocale(routing.locales, value),
);

async function connect(): Promise<{ backend: CartBackend; cookie: string }> {
  const { SHOPIFY_STORE_DOMAIN: domain, SHOPIFY_STOREFRONT_PRIVATE_TOKEN: privateToken } =
    process.env;
  if (!domain || !privateToken) return { backend: demoCart, cookie: "atelier-demo-cart" };
  const buyerIp = (await headers()).get("x-forwarded-for")?.split(",")[0].trim();
  return { backend: shopifyCart({ domain, privateToken, buyerIp }), cookie: "atelier-cart" };
}

/** Runs one change and remembers in a cookie which cart belongs to this visitor. */
async function withCart(
  run: (backend: CartBackend, key: string | undefined) => Promise<StoredCart | "full" | undefined>,
): Promise<CartResult> {
  try {
    const { backend, cookie } = await connect();
    const jar = await cookies();
    const stored = await run(backend, jar.get(cookie)?.value);
    if (stored === "full") return { problem: "full" };
    if (!stored || stored.cart.rings.length === 0) {
      jar.delete(cookie);
      return { cart: EMPTY_CART };
    }
    jar.set(cookie, stored.key, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: TWO_WEEKS,
    });
    return { cart: stored.cart };
  } catch (error) {
    console.error("The cart failed.", error);
    return { problem: "failed" };
  }
}

/** Everything the workshop needs, in the customer's language. */
async function describe(
  { metal, style, shape, carat, origin, size, engraving }: Design,
  locale: z.infer<typeof localeSchema>,
) {
  const t = await getTranslations({ locale });
  const format = await getFormatter({ locale });
  return {
    [t("option.metal")]: t(`metal.${metal}`),
    [t("option.style")]: t(`style.${style}`),
    [t("option.shape")]: t(`shape.${shape}`),
    [t("option.carat")]: format.number(carat, { minimumFractionDigits: 1 }),
    [t("option.origin")]: t(`origin.${origin}`),
    [t("option.size")]: t("fit.size", { eu: size, us: format.number(usRingSize(size)) }),
    ...(engraving.trim() && { [t("option.engraving")]: engraving.trim() }),
  };
}

// These functions can be called by anyone, so each argument is checked again.

export async function loadCart(currency: unknown): Promise<CartResult> {
  return withCart(async (backend, key) =>
    key ? backend.read(key, currencySchema.parse(currency)) : undefined,
  );
}

export async function addToCart(
  design: unknown,
  currency: unknown,
  locale: unknown,
): Promise<CartResult> {
  return withCart(async (backend, key) => {
    const ring = designSchema.parse(design);
    const details = await describe(ring, localeSchema.parse(locale));
    return backend.add(key, ring, currencySchema.parse(currency), details);
  });
}

export async function removeFromCart(ringId: unknown, currency: unknown): Promise<CartResult> {
  return withCart(async (backend, key) =>
    key
      ? backend.remove(key, z.string().parse(ringId), currencySchema.parse(currency))
      : undefined,
  );
}
