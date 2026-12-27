"use client";

import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./button";

export const Sheet = Dialog.Root;
export const SheetTrigger = Dialog.Trigger;

type SheetContentProps = {
  title: string;
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
};

/** A panel that slides over the page from the right. */
export function SheetContent({ title, closeLabel, children, footer }: SheetContentProps) {
  return (
    <Dialog.Portal>
      <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/35 transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none" />
      <Dialog.Popup className="fixed inset-y-0 right-0 z-50 flex w-[min(28rem,100%-2rem)] flex-col bg-paper shadow-[-24px_0_60px_rgb(0_0_0/0.16)] outline-none transition-transform duration-300 data-ending-style:translate-x-full data-starting-style:translate-x-full motion-reduce:transition-none">
        <div className="flex items-center justify-between gap-4 border-b border-line py-3 pr-4 pl-6">
          <Dialog.Title className="font-display text-[26px]/[1.12]">{title}</Dialog.Title>
          <Dialog.Close render={<Button variant="icon" aria-label={closeLabel} />}>
            <X aria-hidden />
          </Dialog.Close>
        </div>
        <div className="grow overflow-y-auto overscroll-contain px-6 pb-6">{children}</div>
        {footer && (
          <div className="grid gap-4 border-t border-line px-6 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        )}
      </Dialog.Popup>
    </Dialog.Portal>
  );
}
