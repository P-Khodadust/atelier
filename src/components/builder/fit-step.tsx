import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { ENGRAVING_MAX_LENGTH, RING_SIZE } from "@/config/options";
import { cleanEngraving, usRingSize } from "@/lib/design";
import { useDesignStore } from "@/store/design-store";

const SIZES = Array.from(
  { length: RING_SIZE.max - RING_SIZE.min + 1 },
  (_, index) => RING_SIZE.min + index,
);

export function FitStep() {
  const t = useTranslations();
  const format = useFormatter();
  const { size, engraving } = useDesignStore((state) => state.design);
  const update = useDesignStore((state) => state.update);
  const id = useId();
  const millimetres = { minimumFractionDigits: 1, maximumFractionDigits: 1 };

  return (
    <>
      <div className="grid gap-3">
        <label htmlFor={`${id}-size`} className="font-semibold">
          {t("option.size")}
        </label>
        <NativeSelect
          id={`${id}-size`}
          aria-describedby={`${id}-size-note`}
          value={size}
          onChange={(event) => update({ size: Number(event.target.value) })}
        >
          {SIZES.map((eu) => (
            <option key={eu} value={eu}>
              {t("fit.size", { eu, us: format.number(usRingSize(eu)) })}
            </option>
          ))}
        </NativeSelect>
        <p id={`${id}-size-note`} className="text-sm text-muted">
          {t("fit.sizeNote", { eu: size, diameter: format.number(size / Math.PI, millimetres) })}
        </p>
      </div>
      <div className="grid gap-3">
        <div className="flex items-baseline justify-between">
          <label htmlFor={`${id}-engraving`} className="font-semibold">
            {t("option.engraving")}
          </label>
          <span className="text-sm text-muted tabular-nums">
            {t("fit.engravingCount", { count: [...engraving].length, max: ENGRAVING_MAX_LENGTH })}
          </span>
        </div>
        <Input
          id={`${id}-engraving`}
          aria-describedby={`${id}-engraving-note`}
          autoComplete="off"
          className="font-display text-xl"
          value={engraving}
          onChange={(event) => update({ engraving: cleanEngraving(event.target.value) })}
        />
        <p id={`${id}-engraving-note`} className="text-sm text-muted">
          {t("fit.engravingNote")}
        </p>
      </div>
    </>
  );
}
