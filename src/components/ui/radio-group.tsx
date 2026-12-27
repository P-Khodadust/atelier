"use client";

import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { cn } from "cn";

export function RadioGroup<Value>({ className, ...props }: RadioGroupPrimitive.Props<Value>) {
  return <RadioGroupPrimitive className={cn("grid gap-2", className)} {...props} />;
}

/** A choice shown as a tile. The whole tile can be clicked. */
export function RadioTile({ className, ...props }: RadioPrimitive.Root.Props) {
  return (
    <RadioPrimitive.Root
      className={cn(
        "cut-tile flex min-h-11 cursor-pointer flex-col items-center justify-end gap-2 border border-line px-0.5 pt-3 pb-2 text-center text-[13px] transition @[29rem]:text-sm hover:border-control data-checked:border-gold data-checked:inset-ring data-checked:inset-ring-gold",
        className,
      )}
      {...props}
    />
  );
}

/** A choice shown as a round swatch of colour. */
export function RadioSwatch({ className, ...props }: RadioPrimitive.Root.Props) {
  return (
    <RadioPrimitive.Root
      className={cn(
        "size-11 cursor-pointer rounded-full border border-ink/10 transition outline-offset-8 hover:scale-105 data-checked:shadow-[0_0_0_3px_var(--paper),0_0_0_5px_var(--gold)]",
        className,
      )}
      {...props}
    />
  );
}

/** A choice shown as plain text. */
export function RadioText(props: RadioPrimitive.Root.Props) {
  return (
    <RadioPrimitive.Root
      className={({ checked }) => cn("plain-option", checked && "plain-option-selected")}
      {...props}
    />
  );
}
