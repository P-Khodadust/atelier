import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { RingViewer } from "@/components/viewer/ring-viewer";
import { routing } from "@/i18n/routing";
import { DEFAULT_DESIGN } from "@/lib/design";
import { priceDesign } from "@/lib/pricing";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const t = await getTranslations();
  const format = await getFormatter();
  const { metal, style, shape, carat } = DEFAULT_DESIGN;
  const { total } = priceDesign(DEFAULT_DESIGN, "EUR");

  return (
    <main>
      <div className="h-[80svh]">
        <RingViewer label={t("home.preview")} />
      </div>
      <h1 className="font-display text-3xl">{t("home.heading")}</h1>
      <p>
        {t("home.startingDesign", {
          metal: t(`metal.${metal}`),
          style: t(`style.${style}`),
          shape: t(`shape.${shape}`),
          carat: format.number(carat, { minimumFractionDigits: 1 }),
        })}
      </p>
      <p>
        {t("home.price", {
          price: format.number(total, {
            style: "currency",
            currency: "EUR",
            maximumFractionDigits: 0,
          }),
        })}
      </p>
    </main>
  );
}
