import { describe, expect, it } from "vitest";
import { DEMO_CART_LIMIT, demoCart } from "@/lib/cart/demo-cart";
import { DEFAULT_DESIGN, type Design } from "@/lib/design";
import { priceDesign } from "@/lib/pricing";

const LONGEST: Design = {
  ...DEFAULT_DESIGN,
  metal: "yellow-gold",
  style: "three-stone",
  shape: "cushion",
  origin: "lab-grown",
  carat: 2.5,
  engraving: "♥".repeat(20),
};

async function fill(count: number, design = DEFAULT_DESIGN) {
  let key: string | undefined;
  for (let index = 0; index < count; index++) {
    const stored = await demoCart.add(key, design, "EUR", {});
    if (stored === "full") throw new Error("The cart is full too early.");
    key = stored.key;
  }
  return key;
}

describe("demo cart", () => {
  it("keeps rings with their design and price", async () => {
    const key = await fill(2, LONGEST);
    const stored = await demoCart.read(key ?? "", "USD");
    const price = priceDesign(LONGEST, "USD").total;
    expect(stored?.cart).toMatchObject({ total: price * 2, currency: "USD" });
    expect(stored?.cart.rings).toHaveLength(2);
    expect(stored?.cart.rings[0]).toMatchObject({ design: LONGEST, price });
  });

  it("removes only the chosen ring", async () => {
    const key = (await fill(2)) ?? "";
    const [first, second] = (await demoCart.read(key, "EUR"))?.cart.rings ?? [];
    const stored = await demoCart.remove(key, first.id, "EUR");
    expect(stored?.cart.rings.map(({ id }) => id)).toEqual([second.id]);
  });

  it("fits into one cookie when it is full of long designs", async () => {
    const key = (await fill(DEMO_CART_LIMIT, LONGEST)) ?? "";
    expect(encodeURIComponent(key).length).toBeLessThan(3800);
    expect(await demoCart.add(key, DEFAULT_DESIGN, "EUR", {})).toBe("full");
  });

  it("starts empty when the cookie was changed by hand", async () => {
    for (const key of ["", "nonsense", '{"a":1}', '[["x"]]']) {
      expect((await demoCart.read(key, "EUR"))?.cart.rings).toEqual([]);
    }
  });
});
