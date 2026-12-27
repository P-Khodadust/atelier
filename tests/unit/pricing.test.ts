import { describe, expect, it } from "vitest";
import { ORIGINS, SHAPES } from "@/config/options";
import prices from "@/config/prices.json";
import { DEFAULT_DESIGN } from "@/lib/design";
import { priceDesign } from "@/lib/pricing";

describe("priceDesign", () => {
  it("adds metal, style and stone", () => {
    expect(priceDesign({ ...DEFAULT_DESIGN, metal: "platinum", style: "pave" }, "EUR")).toEqual({
      metal: 1390,
      style: 620,
      stone: 5200,
      total: 7210,
    });
  });

  it("prices weights between two table points", () => {
    expect(priceDesign({ ...DEFAULT_DESIGN, carat: 1.1 }, "EUR").stone).toBe(6320);
  });

  it("covers the lightest and heaviest stone", () => {
    expect(priceDesign({ ...DEFAULT_DESIGN, carat: 0.5 }, "EUR").stone).toBe(1450);
    expect(priceDesign({ ...DEFAULT_DESIGN, carat: 3 }, "EUR").stone).toBe(41000);
  });

  it("shows a total that matches its lines in dollars", () => {
    const { metal, style, stone, total } = priceDesign({ ...DEFAULT_DESIGN, carat: 1.3 }, "USD");
    expect(metal).toBe(1127);
    expect(metal + style + stone).toBe(total);
  });
});

describe("price table", () => {
  it.each(ORIGINS.flatMap((origin) => SHAPES.map((shape) => [origin, shape] as const)))(
    "has a rising price for every weight of %s %s",
    (origin, shape) => {
      const amounts = prices.stone[origin][shape];
      expect(amounts).toHaveLength(prices.caratPoints.length);
      expect(amounts).toEqual([...amounts].sort((a, b) => a - b));
    },
  );
});
