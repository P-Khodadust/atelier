export const METALS = ["yellow-gold", "white-gold", "rose-gold", "platinum"] as const;
export const STYLES = ["solitaire", "pave", "three-stone"] as const;
export const SHAPES = ["round", "oval", "emerald", "pear", "cushion"] as const;
export const ORIGINS = ["natural", "lab-grown"] as const;
export const CURRENCIES = ["EUR", "USD"] as const;

export const CARAT = { min: 0.5, max: 3, step: 0.1 } as const;

/** EU ring sizes are the inner circumference in millimetres. */
export const RING_SIZE = { min: 46, max: 64 } as const;

export const ENGRAVING_MAX_LENGTH = 20;

export type Metal = (typeof METALS)[number];
export type Style = (typeof STYLES)[number];
export type Shape = (typeof SHAPES)[number];
export type Origin = (typeof ORIGINS)[number];
export type Currency = (typeof CURRENCIES)[number];
