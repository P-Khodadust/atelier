import { describe, expect, it } from "vitest";
import { CARAT, RING_SIZE } from "@/config/options";
import {
  cleanEngraving,
  DEFAULT_DESIGN,
  designFromParams,
  designSchema,
  designToParams,
  usRingSize,
  type Design,
} from "@/lib/design";

const design: Design = {
  metal: "platinum",
  style: "three-stone",
  shape: "pear",
  origin: "lab-grown",
  carat: 1.7,
  size: 51,
  engraving: "Für immer & ewig ♥",
};

describe("shared links", () => {
  it("reopens the exact design that was shared", () => {
    const query = designToParams(design).toString();
    expect(designFromParams(new URLSearchParams(query))).toEqual(design);
  });

  it("keeps every carat step the slider can produce", () => {
    const steps = Math.round((CARAT.max - CARAT.min) / CARAT.step);
    for (let step = 0; step <= steps; step++) {
      const carat = Number((CARAT.min + step * CARAT.step).toFixed(1));
      expect(designFromParams(designToParams({ ...design, carat })).carat).toBe(carat);
    }
  });

  it("opens the default design when the link has no options", () => {
    expect(designFromParams(new URLSearchParams())).toEqual(DEFAULT_DESIGN);
  });

  it("replaces only the values it cannot read", () => {
    const params = new URLSearchParams("metal=tin&shape=oval&carat=99&size=&engraving=<b>Hi</b>");
    expect(designFromParams(params)).toEqual({
      ...DEFAULT_DESIGN,
      shape: "oval",
      engraving: "bHib",
    });
  });
});

describe("designSchema", () => {
  it("accepts a valid design and rejects changed values", () => {
    expect(designSchema.safeParse(design).success).toBe(true);
    for (const change of [{ carat: 1.75 }, { carat: 3.1 }, { size: 54.5 }, { engraving: "<3" }]) {
      expect(designSchema.safeParse({ ...design, ...change }).success).toBe(false);
    }
  });
});

describe("cleanEngraving", () => {
  it("shortens long text without splitting a character", () => {
    expect(cleanEngraving("ä".repeat(30))).toBe("ä".repeat(20));
  });

  it("engraves the heart that phone keyboards type", () => {
    expect(cleanEngraving("A ❤️ B")).toBe("A ♥ B");
  });
});

describe("usRingSize", () => {
  it("matches common size charts", () => {
    expect([49, 52, 54, 57].map(usRingSize)).toEqual([5, 6, 7, 8]);
    expect(usRingSize(RING_SIZE.min)).toBeGreaterThan(0);
  });
});
