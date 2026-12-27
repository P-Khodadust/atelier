import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SheetTrigger } from "@/components/ui/sheet";

type ListTriggerProps = { icon: LucideIcon; label: string; count: number };

/** A header icon that opens a list and shows how much is in it. */
export function ListTrigger({ icon: Icon, label, count }: ListTriggerProps) {
  return (
    <SheetTrigger render={<Button variant="icon" className="relative" aria-label={label} />}>
      <Icon aria-hidden />
      {count > 0 && (
        <span className="absolute top-1 right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-ink px-1 text-[11px] leading-none text-paper tabular-nums">
          {count}
        </span>
      )}
    </SheetTrigger>
  );
}
