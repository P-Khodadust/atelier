import { z } from "zod";
import { type Design, designSchema, designToParams } from "@/lib/design";

const KEY = "atelier:saved-designs";

const savedDesignSchema = z.object({
  design: designSchema,
  /** A small picture of the ring. Missing where the 3D view does not work. */
  image: z.string().startsWith("data:image/").optional(),
});
export type SavedDesign = z.infer<typeof savedDesignSchema>;

export const isSameDesign = (a: Design, b: Design) =>
  designToParams(a).toString() === designToParams(b).toString();

/** Newest first. Entries that no longer fit the options are left out. */
export function readSavedDesigns(): SavedDesign[] {
  try {
    const entries: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return z.array(z.unknown()).parse(entries).flatMap((entry) => {
      const { data } = savedDesignSchema.safeParse(entry);
      return data ? [data] : [];
    });
  } catch {
    return [];
  }
}

/** Returns false when the browser refuses, for example because its storage is full. */
export function writeSavedDesigns(designs: SavedDesign[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(designs));
    return true;
  } catch {
    return false;
  }
}
