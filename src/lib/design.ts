import { z } from "zod";
import {
  CARAT,
  ENGRAVING_MAX_LENGTH,
  METALS,
  ORIGINS,
  RING_SIZE,
  SHAPES,
  STYLES,
} from "@/config/options";

const NOT_ENGRAVABLE = /[^\p{L}\p{M}\p{N} .,&+'’♥∞-]/gu;

/** Phone keyboards type the heart as an emoji. */
const HEART_EMOJI = /❤\uFE0F?/g;

/** Drops characters the engraver cannot cut and shortens the text to fit the band. */
export function cleanEngraving(text: string): string {
  const allowed = text.normalize("NFC").replace(HEART_EMOJI, "♥").replace(NOT_ENGRAVABLE, "");
  return [...allowed].slice(0, ENGRAVING_MAX_LENGTH).join("");
}

/** Strict rules. Orders must pass these unchanged, so a bad value is never swapped silently. */
export const designSchema = z.object({
  metal: z.enum(METALS),
  style: z.enum(STYLES),
  shape: z.enum(SHAPES),
  origin: z.enum(ORIGINS),
  carat: z.number().min(CARAT.min).max(CARAT.max).multipleOf(CARAT.step),
  size: z.int().min(RING_SIZE.min).max(RING_SIZE.max),
  engraving: z.string().refine((text) => text === cleanEngraving(text)),
});

export type Design = z.infer<typeof designSchema>;

export const DEFAULT_DESIGN: Design = {
  metal: "yellow-gold",
  style: "solitaire",
  shape: "round",
  origin: "natural",
  carat: 1,
  size: 54,
  engraving: "",
};

const { shape: fields } = designSchema;

/** Links may be old or hand-edited, so each unreadable value falls back to its default. */
const linkSchema = z.object({
  metal: fields.metal.catch(DEFAULT_DESIGN.metal),
  style: fields.style.catch(DEFAULT_DESIGN.style),
  shape: fields.shape.catch(DEFAULT_DESIGN.shape),
  origin: fields.origin.catch(DEFAULT_DESIGN.origin),
  carat: z.coerce.number().pipe(fields.carat).catch(DEFAULT_DESIGN.carat),
  size: z.coerce.number().pipe(fields.size).catch(DEFAULT_DESIGN.size),
  engraving: z.string().transform(cleanEngraving).catch(DEFAULT_DESIGN.engraving),
});

export function designFromParams(params: URLSearchParams): Design {
  return linkSchema.parse(Object.fromEntries(params));
}

export function designToParams(design: Design): URLSearchParams {
  const params = new URLSearchParams({
    metal: design.metal,
    style: design.style,
    shape: design.shape,
    origin: design.origin,
    carat: String(design.carat),
    size: String(design.size),
  });
  if (design.engraving) params.set("engraving", design.engraving);
  return params;
}

/** US size n has an inner circumference of 36.5 mm + n × 2.55 mm. Rounded to half sizes. */
export function usRingSize(euSize: number): number {
  return Math.round(((euSize - 36.5) / 2.55) * 2) / 2;
}
