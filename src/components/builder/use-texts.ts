import { useFormatter, useTranslations } from "next-intl";
import type { Design } from "@/lib/design";
import { useDesignStore } from "@/store/design-store";

/** Prices, weights and stones, written the way the visitor's language writes them. */
export function useTexts() {
  const t = useTranslations("diamond");
  const tShape = useTranslations("shape");
  const tOrigin = useTranslations("origin");
  const format = useFormatter();
  const currency = useDesignStore((state) => state.currency);

  const carat = (value: number) => format.number(value, { minimumFractionDigits: 1 });
  return {
    carat,
    /** In the visitor's currency, unless the amount comes with its own. */
    price: (amount: number, code: string = currency) =>
      format.number(amount, {
        style: "currency",
        currency: code,
        trailingZeroDisplay: "stripIfInteger",
      }),
    stone: (design: Design) =>
      t("summary", {
        shape: tShape(design.shape),
        carat: carat(design.carat),
        origin: tOrigin(design.origin),
      }),
  };
}
