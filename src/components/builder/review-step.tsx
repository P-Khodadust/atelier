import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { usRingSize } from "@/lib/design";
import { priceDesign } from "@/lib/pricing";
import { type Step, useDesignStore } from "@/store/design-store";
import { AppointmentSheet } from "./appointment-sheet";
import { DesignActions } from "./design-actions";
import { useTexts } from "./use-texts";

type Line = { label: string; value: string; price: string };

export function ReviewStep() {
  const t = useTranslations();
  const format = useFormatter();
  const texts = useTexts();
  const { design, currency, goTo } = useDesignStore();
  const price = priceDesign(design, currency);
  const { metal, style, size, engraving } = design;
  const amount = (value: number) => (value === 0 ? t("review.included") : texts.price(value));

  const sections: [Step, Line[]][] = [
    [
      "setting",
      [
        { label: t("option.metal"), value: t(`metal.${metal}`), price: amount(price.metal) },
        { label: t("option.style"), value: t(`style.${style}`), price: amount(price.style) },
      ],
    ],
    [
      "diamond",
      [{ label: t("step.diamond.name"), value: texts.stone(design), price: amount(price.stone) }],
    ],
    [
      "fit",
      [
        {
          label: t("option.size"),
          value: t("fit.size", { eu: size, us: format.number(usRingSize(size)) }),
          price: t("review.included"),
        },
        {
          label: t("option.engraving"),
          value: engraving.trim() || t("review.noEngraving"),
          price: engraving.trim() && t("review.included"),
        },
      ],
    ],
  ];

  return (
    <div>
      {sections.map(([step, lines]) => (
        <section key={step} className="border-t border-line py-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">{t(`step.${step}.name`)}</h2>
            <Button variant="quiet" onClick={() => goTo(step)}>
              {t("review.change")}
              <span className="sr-only">: {t(`step.${step}.name`)}</span>
            </Button>
          </div>
          <dl className="grid gap-2">
            {lines.map(({ label, value, price }) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="sr-only">{label}</dt>
                <dd className="text-muted wrap-anywhere">{value}</dd>
                <dd className="shrink-0 tabular-nums">{price}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <section className="flex items-center justify-between gap-4 border-t border-line py-3">
        <h2 className="font-semibold">{t("appointment.invite")}</h2>
        <AppointmentSheet />
      </section>
      <div className="border-t border-line pt-6">
        <DesignActions />
      </div>
    </div>
  );
}
