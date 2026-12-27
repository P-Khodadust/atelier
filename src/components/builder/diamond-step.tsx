import { useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";
import { Slider } from "@/components/ui/slider";
import { CARAT, ORIGINS, type Shape, SHAPES } from "@/config/options";
import { useDesignStore } from "@/store/design-store";
import { TileGroup } from "./tile-group";
import { useTexts } from "./use-texts";

export function DiamondStep({ drawings }: { drawings: Record<Shape, ReactNode> }) {
  const t = useTranslations();
  const texts = useTexts();
  const { shape, carat, origin } = useDesignStore((state) => state.design);
  const update = useDesignStore((state) => state.update);
  const caratLabel = useId();

  return (
    <>
      <TileGroup
        label={t("option.shape")}
        options={SHAPES}
        value={shape}
        onChange={(value) => update({ shape: value })}
        className="grid-cols-5"
      >
        {(option) => (
          <>
            {drawings[option]}
            {t(`shape.${option}`)}
          </>
        )}
      </TileGroup>
      <div className="-mb-3">
        <div className="flex items-baseline justify-between">
          <span id={caratLabel} className="font-semibold">
            {t("option.carat")}
          </span>
          <span className="tabular-nums">{t("diamond.carat", { carat: texts.carat(carat) })}</span>
        </div>
        <Slider
          aria-labelledby={caratLabel}
          valueText={t("diamond.caratSpoken", { carat: texts.carat(carat) })}
          {...CARAT}
          largeStep={0.5}
          value={carat}
          // Steps of 0.1 pick up rounding errors such as 0.7999999999999999.
          onValueChange={(value) => update({ carat: Number(value.toFixed(1)) })}
        />
      </div>
      <div className="grid gap-3">
        <TileGroup
          label={t("option.origin")}
          options={ORIGINS}
          value={origin}
          onChange={(value) => update({ origin: value })}
          className="grid-cols-2"
        >
          {(option) => <span className="pb-1.5 text-base">{t(`origin.${option}`)}</span>}
        </TileGroup>
        <p className="text-sm text-pretty text-muted">{t(`originNote.${origin}`)}</p>
      </div>
    </>
  );
}
