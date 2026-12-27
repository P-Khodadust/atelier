import { create } from "zustand";
import type { Currency } from "@/config/options";
import { DEFAULT_DESIGN, type Design } from "@/lib/design";

export const STEPS = ["setting", "diamond", "fit", "review"] as const;
export type Step = (typeof STEPS)[number];

type DesignStore = {
  design: Design;
  currency: Currency;
  step: Step;
  /** 1 after moving forward, -1 after moving back, 0 until the first move. */
  direction: number;
  update: (change: Partial<Design>) => void;
  setCurrency: (currency: Currency) => void;
  goTo: (step: Step) => void;
};

export const useDesignStore = create<DesignStore>()((set) => ({
  design: DEFAULT_DESIGN,
  currency: "EUR",
  step: "setting",
  direction: 0,
  update: (change) => set(({ design }) => ({ design: { ...design, ...change } })),
  setCurrency: (currency) => set({ currency }),
  goTo: (step) =>
    set((state) => ({ step, direction: Math.sign(STEPS.indexOf(step) - STEPS.indexOf(state.step)) })),
}));
