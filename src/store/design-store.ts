import { create } from "zustand";
import type { Currency } from "@/config/options";
import { DEFAULT_DESIGN, type Design } from "@/lib/design";
import {
  isSameDesign,
  readSavedDesigns,
  type SavedDesign,
  writeSavedDesigns,
} from "@/lib/saved-designs";

export const STEPS = ["setting", "diamond", "fit", "review"] as const;
export type Step = (typeof STEPS)[number];

/** Pictures the ring as it stands on the page, as a square of this many pixels. */
export type TakePhoto = (size: number, background: "stage" | "none") => HTMLCanvasElement;

/** Small enough to keep many of them in the browser. */
export const thumbnail = (takePhoto: TakePhoto) =>
  takePhoto(240, "none").toDataURL("image/webp", 0.85);

type DesignStore = {
  design: Design;
  currency: Currency;
  step: Step;
  /** 1 after moving forward, -1 after moving back, 0 until the first move. */
  direction: number;
  saved: SavedDesign[];
  /** Missing until the 3D ring is on screen. */
  takePhoto?: TakePhoto;
  update: (change: Partial<Design>) => void;
  setCurrency: (currency: Currency) => void;
  goTo: (step: Step) => void;
  /** Shows a design from the saved ones or the cart. */
  open: (design: Design) => void;
  loadSaved: () => void;
  /** Returns false when the browser does not allow saving. */
  save: (image?: string) => boolean;
  removeSaved: (design: Design) => void;
};

export const useDesignStore = create<DesignStore>()((set, get) => {
  /** Reads the list again first, because another tab may have changed it. */
  const storeSaved = (design: Design, added: SavedDesign[]) => {
    const others = readSavedDesigns().filter((entry) => !isSameDesign(entry.design, design));
    const saved = [...added, ...others];
    const stored = writeSavedDesigns(saved);
    if (stored) set({ saved });
    return stored;
  };

  return {
    design: DEFAULT_DESIGN,
    currency: "EUR",
    step: "setting",
    direction: 0,
    saved: [],
    update: (change) => set(({ design }) => ({ design: { ...design, ...change } })),
    setCurrency: (currency) => set({ currency }),
    goTo: (step) =>
      set((state) => ({
        step,
        direction: Math.sign(STEPS.indexOf(step) - STEPS.indexOf(state.step)),
      })),
    open: (design) => {
      get().update(design);
      get().goTo("review");
    },
    loadSaved: () => set({ saved: readSavedDesigns() }),
    save: (image) => {
      const { design } = get();
      return storeSaved(design, [{ design, image }]);
    },
    removeSaved: (design) => void storeSaved(design, []),
  };
});
