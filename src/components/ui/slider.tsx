"use client";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";

type SliderProps = SliderPrimitive.Root.Props<number> & {
  /** What a screen reader says for the current value, such as "1.5 carats". */
  valueText: string;
};

export function Slider({ valueText, "aria-labelledby": labelledBy, ...props }: SliderProps) {
  return (
    <SliderPrimitive.Root thumbAlignment="edge" {...props}>
      <SliderPrimitive.Control className="flex h-11 w-full cursor-pointer touch-none items-center select-none">
        <SliderPrimitive.Track className="h-0.5 w-full bg-control">
          <SliderPrimitive.Indicator className="h-full bg-gold" />
          <SliderPrimitive.Thumb
            aria-labelledby={labelledBy}
            getAriaValueText={() => valueText}
            className="size-6 rounded-full border-2 border-gold bg-paper outline-offset-2 transition-shadow after:absolute after:-inset-2.5 hover:shadow-[0_0_0_4px_color-mix(in_srgb,var(--gold)_18%,transparent)] has-focus-visible:outline-2 has-focus-visible:outline-ink"
          />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}
