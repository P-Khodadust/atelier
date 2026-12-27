import { create } from "zustand";
import { DEFAULT_DESIGN, type Design } from "@/lib/design";

type DesignStore = {
  design: Design;
  update: (change: Partial<Design>) => void;
};

export const useDesignStore = create<DesignStore>()((set) => ({
  design: DEFAULT_DESIGN,
  update: (change) => set(({ design }) => ({ design: { ...design, ...change } })),
}));
