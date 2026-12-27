/** Writes the two products of the configurator, with all variants and prices, for Shopify's import. */
import { writeFileSync } from "node:fs";
import { CARAT, METALS, ORIGINS, SHAPES, STYLES } from "@/config/options";
import { DIAMOND, diamondOptions, SETTING, settingOptions } from "@/lib/cart/shopify-catalog";
import { DEFAULT_DESIGN } from "@/lib/design";
import { priceDesign } from "@/lib/pricing";

const FILE = "shopify-products.csv";
const COLUMNS = [
  "Title",
  "URL handle",
  "Vendor",
  "Status",
  "Option1 name",
  "Option1 value",
  "Option2 name",
  "Option2 value",
  "Option3 name",
  "Option3 value",
  "Price",
];

type Variant = { options: { name: string; value: string }[]; price: number };

/** Only the first row of a product carries its title. The stock is not tracked: rings are made to order. */
function rows({ handle, title }: typeof SETTING, variants: Variant[]) {
  return variants.map(({ options, price }, index) => {
    const isFirst = index === 0;
    const [first, second, third] = options;
    return [
      isFirst ? title : "",
      handle,
      isFirst ? "Atelier" : "",
      isFirst ? "active" : "",
      ...[first, second, third].flatMap((option) => [
        isFirst ? (option?.name ?? "") : "",
        option?.value ?? "",
      ]),
      price.toFixed(2),
    ];
  });
}

const settings = METALS.flatMap((metal) =>
  STYLES.map((style) => {
    const price = priceDesign({ ...DEFAULT_DESIGN, metal, style }, "EUR");
    return { options: settingOptions({ metal, style }), price: price.metal + price.style };
  }),
);

const carats = Array.from(
  { length: Math.round((CARAT.max - CARAT.min) / CARAT.step) + 1 },
  (_, index) => Number((CARAT.min + index * CARAT.step).toFixed(1)),
);
const diamonds = SHAPES.flatMap((shape) =>
  ORIGINS.flatMap((origin) =>
    carats.map((carat) => ({
      options: diamondOptions({ shape, origin, carat }),
      price: priceDesign({ ...DEFAULT_DESIGN, shape, origin, carat }, "EUR").stone,
    })),
  ),
);

const cell = (value: string) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
const lines = [COLUMNS, ...rows(SETTING, settings), ...rows(DIAMOND, diamonds)];
writeFileSync(FILE, `${lines.map((line) => line.map(cell).join(",")).join("\n")}\n`);
console.log(`${FILE}: ${settings.length} settings and ${diamonds.length} diamonds, prices in EUR.`);
