import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useTexts } from "@/components/builder/use-texts";
import type { Metal, Shape, Style } from "@/config/options";
import { useDesignStore } from "@/store/design-store";

const LINE_COLORS: Record<Metal, string> = {
  "yellow-gold": "light-dark(#8f671d, #d3a653)",
  "white-gold": "light-dark(#716d64, #c4c0b6)",
  "rose-gold": "light-dark(#a05f45, #dc9f87)",
  platinum: "light-dark(#5a6874, #b3bfca)",
};

type FlatRingProps = { rings: Record<Style, ReactNode>; shapes: Record<Shape, ReactNode> };

/** The design as a drawing, for devices that cannot show it in 3D. */
export function FlatRing({ rings, shapes }: FlatRingProps) {
  const t = useTranslations();
  const texts = useTexts();
  const { design, step } = useDesignStore();

  return (
    <div className="absolute inset-0 flex flex-col items-center gap-3 px-6 pt-16 pb-4">
      <div
        role="img"
        aria-label={t("builder.drawing", {
          metal: t(`metal.${design.metal}`),
          style: t(`style.${design.style}`),
          stone: texts.stone(design),
        })}
        style={{ color: LINE_COLORS[design.metal] }}
        className="grid min-h-0 grow place-items-center *:h-full *:max-h-128 **:stroke-[1.25px] **:[vector-effect:non-scaling-stroke]"
      >
        {step === "diamond" ? shapes[design.shape] : rings[design.style]}
      </div>
      {step !== "diamond" && design.engraving && (
        <p className="font-display text-xl">{design.engraving}</p>
      )}
      <p className="max-w-[44ch] text-center text-sm text-balance text-muted">
        {t("builder.no3d")}
      </p>
    </div>
  );
}
