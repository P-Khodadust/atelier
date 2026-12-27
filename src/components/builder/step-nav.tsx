import { cn } from "cn";
import * as m from "motion/react-m";
import { useTranslations } from "next-intl";
import { STEPS, useDesignStore } from "@/store/design-store";

/** All steps where there is room for them, otherwise "Step 2 of 4". */
export function StepNav() {
  const t = useTranslations();
  const { step, goTo } = useDesignStore();

  return (
    <>
      <p className="text-sm text-muted @[29rem]:hidden">
        {t("builder.progress", { current: STEPS.indexOf(step) + 1, count: STEPS.length })}
      </p>
      <nav aria-label={t("builder.steps")} className="hidden @[29rem]:block">
        <ol className="flex justify-between gap-2 text-[15px]">
          {STEPS.map((option, index) => (
            <li key={option}>
              <button
                type="button"
                onClick={() => goTo(option)}
                aria-current={option === step ? "step" : undefined}
                className={cn(
                  "relative min-h-11 cursor-pointer whitespace-nowrap transition-colors hover:text-ink",
                  option === step ? "font-medium text-ink" : "text-muted",
                )}
              >
                {index + 1} {t(`step.${option}.name`)}
                {option === step && (
                  <m.span layoutId="current-step" className="absolute inset-x-0 bottom-1 h-0.5 bg-gold" />
                )}
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
