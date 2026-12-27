import { beforeEach, expect, it, vi } from "vitest";
import { DEFAULT_DESIGN } from "@/lib/design";
import { readSavedDesigns } from "@/lib/saved-designs";
import { useDesignStore } from "@/store/design-store";

const KEY = "atelier:saved-designs";
let storage: Map<string, string>;
let full: boolean;

beforeEach(() => {
  storage = new Map();
  full = false;
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new DOMException("full", "QuotaExceededError");
      storage.set(key, value);
    },
  });
  useDesignStore.setState({ design: DEFAULT_DESIGN, saved: [] });
});

const metals = () => useDesignStore.getState().saved.map(({ design }) => design.metal);

it("keeps the newest design first and saves each design once", () => {
  const { save, update } = useDesignStore.getState();
  save();
  update({ metal: "platinum" });
  save();
  update({ metal: "yellow-gold" });
  save("data:image/webp;base64,AA");
  expect(metals()).toEqual(["yellow-gold", "platinum"]);
  expect(readSavedDesigns()).toEqual(useDesignStore.getState().saved);
});

it("keeps designs that another tab saved in the meantime", () => {
  const { save, removeSaved } = useDesignStore.getState();
  storage.set(KEY, JSON.stringify([{ design: { ...DEFAULT_DESIGN, metal: "rose-gold" } }]));
  save();
  expect(metals()).toEqual(["yellow-gold", "rose-gold"]);
  removeSaved(DEFAULT_DESIGN);
  expect(metals()).toEqual(["rose-gold"]);
});

it("says when the browser refuses to save, and leaves the list alone", () => {
  const { save, update } = useDesignStore.getState();
  expect(save()).toBe(true);
  full = true;
  update({ metal: "platinum" });
  expect(save()).toBe(false);
  expect(metals()).toEqual(["yellow-gold"]);
});

it("skips damaged entries and survives unreadable storage", () => {
  const good = { design: DEFAULT_DESIGN };
  const badOption = { design: { ...DEFAULT_DESIGN, metal: "tin" } };
  const badImage = { ...good, image: "https://example.com/track.png" };
  storage.set(KEY, JSON.stringify([badOption, good, badImage, 7]));
  expect(readSavedDesigns()).toEqual([good]);
  storage.set(KEY, "{not json");
  expect(readSavedDesigns()).toEqual([]);
});
