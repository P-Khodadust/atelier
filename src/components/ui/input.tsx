import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "cn";
import type { ComponentProps } from "react";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <InputPrimitive
      className={cn(
        "cut-tile h-12 w-full min-w-0 border border-control bg-paper px-4 text-base transition-colors placeholder:text-muted hover:border-ink",
        className,
      )}
      {...props}
    />
  );
}
