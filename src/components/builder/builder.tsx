"use client";

import { cn } from "cn";
import { ChevronLeft } from "lucide-react";
import { AnimatePresence, LazyMotion, MotionConfig, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { RingViewer } from "@/components/viewer/ring-viewer";
import type { Shape, Style } from "@/config/options";
import { priceDesign } from "@/lib/pricing";
import { useCartStore } from "@/store/cart-store";
import { type Step, STEPS, thumbnail, useDesignStore } from "@/store/design-store";
import { DiamondStep } from "./diamond-step";
import { FitStep } from "./fit-step";
import { HeaderTools } from "./header-tools";
import { ReviewStep } from "./review-step";
import { SettingStep } from "./setting-step";
import { StepNav } from "./step-nav";
import { useDesignLink } from "./use-design-link";
import { useTexts } from "./use-texts";

const loadFeatures = () => import("./motion-features").then((features) => features.default);

/** Drawn on the server, so that the browser does not have to load three.js for them. */
type Drawings = {
  rings: Record<Style, ReactNode>;
  styles: Record<Style, ReactNode>;
  shapes: Record<Shape, ReactNode>;
};

function StepTitle({ step }: { step: Step }) {
  const t = useTranslations("step");
  const title = useRef<HTMLHeadingElement>(null);
  // After a move, screen readers and the Tab key continue from the new step.
  useEffect(() => {
    if (useDesignStore.getState().direction === 0) return;
    title.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return (
    <h1
      ref={title}
      tabIndex={-1}
      className={cn(
        "font-display text-balance outline-none",
        step === STEPS[0] ? "text-[30px]/[1.12] @[29rem]:text-[44px]/[1.12]" : "text-[26px]/[1.12]",
      )}
    >
      {t(`${step}.title`)}
    </h1>
  );
}

function Footer() {
  const t = useTranslations("builder");
  const texts = useTexts();
  const locale = useLocale();
  const { design, currency, step, goTo, takePhoto } = useDesignStore();
  const { add, busy } = useCartStore();
  const index = STEPS.indexOf(step);
  const previous = STEPS[index - 1];
  const next = STEPS[index + 1];

  return (
    <div className="sticky bottom-0 mt-auto flex items-center justify-between gap-4 border-t border-line bg-paper px-6 pt-3 max-[22rem]:px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] @[29rem]:px-8 @[29rem]:py-5">
      <p role="status" className="grid">
        <span className="text-sm text-muted">{t("total")}</span>
        <span className="text-2xl leading-tight font-medium tracking-[-0.01em] tabular-nums @[29rem]:text-[30px]">
          {texts.price(priceDesign(design, currency).total)}
        </span>
      </p>
      <div className="flex items-center gap-2">
        {previous && (
          <Button
            variant="icon"
            // Narrow screens need the room, and the review links to every step.
            className={cn(!next && "hidden @[29rem]:inline-flex")}
            aria-label={t("back")}
            onClick={() => goTo(previous)}
          >
            <ChevronLeft aria-hidden />
          </Button>
        )}
        {next ? (
          <Button onClick={() => goTo(next)}>{t("next")}</Button>
        ) : (
          <Button
            className="max-[22rem]:px-4"
            disabled={busy}
            focusableWhenDisabled
            onClick={({ detail: clicks }) => {
              // "Next" was in this place, so the second half of a double click does not count.
              if (clicks > 1) return;
              void add(design, currency, locale, takePhoto && thumbnail(takePhoto));
            }}
          >
            {t("addToCart")}
          </Button>
        )}
      </div>
    </div>
  );
}

export function Builder({ drawings }: { drawings: Drawings }) {
  const { step, direction } = useDesignStore();
  const reducedMotion = useReducedMotion();
  useDesignLink();
  const steps = {
    setting: <SettingStep drawings={drawings.styles} />,
    diamond: <DiamondStep drawings={drawings.shapes} />,
    fit: <FitStep />,
    review: <ReviewStep />,
  };

  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig transition={{ duration: reducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}>
        <main className="relative grid wide:grid-cols-[minmax(0,1fr)_clamp(22rem,41vw,34rem)]">
          <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between py-2 pr-3 pl-6 max-[22rem]:pr-1 max-[22rem]:pl-4 wide:pr-6 wide:pl-8">
            <p className="font-display text-[26px] leading-none max-[22rem]:text-xl">Atelier</p>
            <HeaderTools />
          </header>
          <div className="sticky top-0 z-10 h-[42svh] wide:h-svh">
            <RingViewer rings={drawings.rings} shapes={drawings.shapes} />
          </div>
          <div className="@container flex min-h-[58svh] flex-col wide:min-h-svh wide:pt-16">
            <div className="grid gap-2 px-6 pt-5 pb-8 @[29rem]:gap-6 @[29rem]:px-8">
              <StepNav />
              <AnimatePresence mode="wait" initial={false} custom={direction}>
                <m.section
                  key={step}
                  custom={direction}
                  variants={{
                    enter: (towards: number) => ({ opacity: 0, x: towards * 16 }),
                    shown: { opacity: 1, x: 0 },
                    leave: { opacity: 0, transition: { duration: reducedMotion ? 0 : 0.1 } },
                  }}
                  initial="enter"
                  animate="shown"
                  exit="leave"
                  className="grid gap-6 @[29rem]:gap-8"
                >
                  <StepTitle step={step} />
                  {steps[step]}
                </m.section>
              </AnimatePresence>
            </div>
            <Footer />
          </div>
        </main>
      </MotionConfig>
    </LazyMotion>
  );
}
