import { hasLocale } from "next-intl";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { routing } from "@/i18n/routing";
import { type Design, usRingSize } from "./design";

export const localeSchema = z.custom<(typeof routing.locales)[number]>((value) =>
  hasLocale(routing.locales, value),
);

/** Everything the workshop needs, in the customer's language. */
export async function describeDesign(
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
