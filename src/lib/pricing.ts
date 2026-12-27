import type { Currency, Metal, Origin, Shape, Style } from "@/config/options";
import prices from "@/config/prices.json";
import type { Design } from "@/lib/design";

type PriceTable = {
  currencyRates: Record<Currency, number>;
  metal: Record<Metal, number>;
  style: Record<Style, number>;
  /** Carat weights that the stone prices below refer to, in the same order. */
  caratPoints: number[];
  stone: Record<Origin, Record<Shape, number[]>>;
};

/** Whole euros. The type annotation makes a missing option a compile error. */
const table: PriceTable = prices;

export type PriceBreakdown = {
  metal: number;
  style: number;
  stone: number;
  total: number;
};

function stonePrice({ origin, shape, carat }: Pick<Design, "origin" | "shape" | "carat">): number {
  const points = table.caratPoints;
  const amounts = table.stone[origin][shape];
  const upper = Math.max(1, points.findIndex((point) => carat <= point));
  const lower = upper - 1;
  const position = (carat - points[lower]) / (points[upper] - points[lower]);
  return amounts[lower] + position * (amounts[upper] - amounts[lower]);
}

/** Each line is rounded before adding, so the breakdown always sums to the total. */
export function priceDesign(design: Design, currency: Currency): PriceBreakdown {
  const convert = (euros: number) => Math.round(euros * table.currencyRates[currency]);
  const metal = convert(table.metal[design.metal]);
  const style = convert(table.style[design.style]);
  const stone = convert(stonePrice(design));
  return { metal, style, stone, total: metal + style + stone };
}
