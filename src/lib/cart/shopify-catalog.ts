import en from "../../../messages/en.json";
import type { Design } from "@/lib/design";

/**
 * How a ring maps to products in the shop. The shop has no prices per cart line, so a ring is two
 * lines: a setting (metal × style) and a diamond (shape × origin × carat).
 */
export const SETTING = { handle: "atelier-setting", title: "Atelier ring setting" };
export const DIAMOND = { handle: "atelier-diamond", title: "Atelier diamond" };

type Option = { name: string; value: string };

export const settingOptions = ({ metal, style }: Pick<Design, "metal" | "style">): Option[] => [
  { name: "Metal", value: en.metal[metal] },
  { name: "Style", value: en.style[style] },
];

export const diamondOptions = ({
  shape,
  origin,
  carat,
}: Pick<Design, "shape" | "origin" | "carat">): Option[] => [
  { name: "Shape", value: en.shape[shape] },
  { name: "Origin", value: en.origin[origin] },
  { name: "Carat", value: carat.toFixed(1) },
];
