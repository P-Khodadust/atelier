import { useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";
import { RadioGroup, RadioSwatch } from "@/components/ui/radio-group";
import { type Metal, METALS, type Style, STYLES } from "@/config/options";
import { useDesignStore } from "@/store/design-store";
import { TileGroup } from "./tile-group";

const SWATCHES: Record<Metal, string> = {
  "yellow-gold": "from-[#f3dda0] to-[#c99a3f]",
  "white-gold": "from-[#f6f4ef] to-[#bdb9b0]",
  "rose-gold": "from-[#f6d3c2] to-[#c98a70]",
  platinum: "from-[#edf0f2] to-[#9fa8af]",
};

export function SettingStep({ drawings }: { drawings: Record<Style, ReactNode> }) {
  const t = useTranslations();
  const { metal, style } = useDesignStore((state) => state.design);
  const update = useDesignStore((state) => state.update);
  const metalLabel = useId();

  return (
    <>
      <div className="grid gap-3">
        <span id={metalLabel} className="font-semibold">
          {t("option.metal")}
        </span>
        <RadioGroup
          aria-labelledby={metalLabel}
          value={metal}
          onValueChange={(value: Metal) => update({ metal: value })}
          className="grid-cols-4"
        >
          {METALS.map((option) => (
            <label
              key={option}
              className="grid cursor-pointer justify-items-center gap-3 pt-1.5 text-center text-sm"
            >
              <RadioSwatch value={option} className={`bg-linear-135 ${SWATCHES[option]}`} />
              {t(`metal.${option}`)}
            </label>
          ))}
        </RadioGroup>
      </div>
      <TileGroup
        label={t("option.style")}
        options={STYLES}
        value={style}
        onChange={(value) => update({ style: value })}
        className="grid-cols-3"
      >
        {(option) => (
          <>
            {drawings[option]}
            {t(`style.${option}`)}
          </>
        )}
      </TileGroup>
    </>
  );
}
