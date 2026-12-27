import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

/** Also for links that look like a button. */
export const buttonVariants = cva(
  "inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 font-medium whitespace-nowrap transition select-none active:translate-y-px data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        solid: "cut-button min-h-12 bg-ink px-6 text-paper hover:bg-ink/88",
        quiet: "text-ink underline decoration-control underline-offset-4 hover:decoration-ink",
        tile: "cut-tile flex-col border border-control px-1 py-3 text-center text-[13px] leading-tight whitespace-normal hover:border-ink @[29rem]:text-sm",
        icon: "size-11 rounded-full text-ink hover:bg-paper/70",
      },
    },
    defaultVariants: { variant: "solid" },
  },
);

export function Button({
  className,
  variant,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return <ButtonPrimitive className={cn(buttonVariants({ variant }), className)} {...props} />;
}
