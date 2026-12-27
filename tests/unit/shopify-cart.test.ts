import { afterEach, describe, expect, it, vi } from "vitest";
import { shopifyCart } from "@/lib/cart/shopify-cart";
import { DEFAULT_DESIGN } from "@/lib/design";

type Line = { merchandiseId: string; attributes: { key: string; value: string }[] };
type Variables = { lines?: Line[]; input?: { lines: Line[] }; lineIds?: string[]; cartId?: string };

const PRICES: Record<string, number> = { "setting-variant": 980.5, "diamond-variant": 5200 };

/** Answers like Shopify, with one cart in memory. */
function fakeShop({ soldOut = [] as string[], missing = false, cartIsGone = false } = {}) {
  let lines: (Line & { id: string })[] = [];
  let exists = !cartIsGone;
  const requests: { url: string; headers: Record<string, string>; variables: Variables }[] = [];

  const cart = () => ({
    id: "cart-1",
    checkoutUrl: "https://shop.test/checkout",
    cost: {
      subtotalAmount: {
        amount: String(lines.reduce((sum, line) => sum + PRICES[line.merchandiseId], 0)),
        currencyCode: "EUR",
      },
    },
    lines: {
      nodes: lines.map((line) => ({
        ...line,
        cost: { totalAmount: { amount: String(PRICES[line.merchandiseId]), currencyCode: "EUR" } },
      })),
    },
  });

  vi.stubGlobal("fetch", async (url: string, init: { body: string; headers: Record<string, string> }) => {
    const { query, variables } = JSON.parse(init.body) as { query: string; variables: Variables };
    requests.push({ url, headers: init.headers, variables });
    if (query.includes("query FindVariants")) {
      const product = (id: string) => ({ variantBySelectedOptions: missing ? null : { id } });
      return Response.json({
        data: { setting: product("setting-variant"), diamond: product("diamond-variant") },
      });
    }
    if (query.includes("cartCreate")) exists = true;
    if (!exists) {
      const userErrors = [{ code: "INVALID", message: "The specified cart does not exist." }];
      return Response.json({ data: { change: { cart: null, userErrors } } });
    }
    const added = (variables.input?.lines ?? variables.lines ?? [])
      .filter(({ merchandiseId }) => !soldOut.includes(merchandiseId))
      .map((line) => ({ ...line, id: crypto.randomUUID() }));
    lines = [...added, ...lines].filter(({ id }) => !variables.lineIds?.includes(id));
    return Response.json({ data: { change: { cart: cart(), userErrors: [] } } });
  });

  const backend = shopifyCart({ domain: "shop.test", privateToken: "secret", buyerIp: "192.0.2.1" });
  return { backend, requests, lines: () => lines };
}

const DESIGN = { ...DEFAULT_DESIGN, engraving: "Für immer ♥" };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Shopify cart", () => {
  it("adds a ring as a setting and a diamond, and shows them as one ring", async () => {
    const { backend, requests, lines } = fakeShop();
    const stored = await backend.add(undefined, DESIGN, "EUR", { Metal: "Platinum" });

    expect(stored).toMatchObject({
      key: "cart-1",
      cart: { total: 6180.5, currency: "EUR", checkoutUrl: "https://shop.test/checkout" },
    });
    if (stored === "full") throw new Error("Shopify carts have no limit here.");
    expect(stored.cart.rings).toEqual([{ id: expect.any(String), design: DESIGN, price: 6180.5 }]);
    expect(lines().map(({ merchandiseId }) => merchandiseId)).toEqual([
      "setting-variant",
      "diamond-variant",
    ]);
    expect(lines()[0].attributes).toContainEqual({ key: "Metal", value: "Platinum" });
    expect(requests[0].url).toBe("https://shop.test/api/2026-10/graphql.json");
    expect(requests[0].headers).toMatchObject({
      "Shopify-Storefront-Private-Token": "secret",
      "Shopify-Storefront-Buyer-IP": "192.0.2.1",
    });
  });

  it("removes both lines of a ring and keeps the other ring", async () => {
    const { backend, lines } = fakeShop();
    await backend.add(undefined, DESIGN, "EUR", {});
    await backend.add("cart-1", DEFAULT_DESIGN, "EUR", {});
    const before = await backend.read("cart-1", "EUR");
    const ring = before?.cart.rings.find(({ design }) => design.engraving);
    const after = await backend.remove("cart-1", ring?.id ?? "", "EUR");
    expect(after?.cart.rings).toHaveLength(1);
    expect(after?.cart.rings[0].design).toEqual(DEFAULT_DESIGN);
    expect(lines()).toHaveLength(2);
  });

  it("starts a new cart when the old one is gone", async () => {
    const { backend } = fakeShop({ cartIsGone: true });
    expect(await backend.read("old", "EUR")).toBeUndefined();
    expect(await backend.add("old", DESIGN, "EUR", {})).toMatchObject({ key: "cart-1" });
  });

  it("does not leave half a ring in the cart when the diamond is sold out", async () => {
    const { backend, lines } = fakeShop({ soldOut: ["diamond-variant"] });
    await expect(backend.add(undefined, DESIGN, "EUR", {})).rejects.toThrow("cannot sell");
    expect(lines()).toEqual([]);
  });

  it("names the design when the shop has no matching product", async () => {
    const { backend } = fakeShop({ missing: true });
    await expect(backend.add(undefined, DESIGN, "EUR", {})).rejects.toThrow("metal=");
  });

  it("fails when Shopify reports an error", async () => {
    const { backend } = fakeShop();
    vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
    await expect(backend.read("cart-1", "EUR")).rejects.toThrow("503");
    vi.stubGlobal("fetch", async () => Response.json({ errors: [{ message: "Throttled" }] }));
    await expect(backend.read("cart-1", "EUR")).rejects.toThrow("Throttled");
  });
});
