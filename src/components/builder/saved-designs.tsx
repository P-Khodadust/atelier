import { Bookmark, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import type { Design } from "@/lib/design";
import { priceDesign } from "@/lib/pricing";
import { useDesignStore } from "@/store/design-store";
import { useTexts } from "./use-texts";

export function SavedDesigns() {
  const t = useTranslations();
  const texts = useTexts();
  const { saved, currency, update, goTo, loadSaved, removeSaved } = useDesignStore();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    loadSaved();
    // Fires when another tab saves or removes a design.
    window.addEventListener("storage", loadSaved);
    return () => window.removeEventListener("storage", loadSaved);
  }, [loadSaved]);

  const reopen = (design: Design) => {
    update(design);
    goTo("review");
    setOpen(false);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="icon"
            className="w-auto min-w-11 gap-1 px-2 text-sm tabular-nums"
            aria-label={t("saved.count", { count: saved.length })}
          />
        }
      >
        <Bookmark aria-hidden />
        {saved.length > 0 && saved.length}
      </SheetTrigger>
      <SheetContent title={t("saved.title")} closeLabel={t("saved.close")}>
        {saved.length === 0 && <p className="pt-6 text-muted">{t("saved.empty")}</p>}
        <ul>
          {saved.map(({ design, image }) => {
            const setting = `${t(`metal.${design.metal}`)}, ${t(`style.${design.style}`)}`;
            const stone = texts.stone(design);
            return (
              <li
                key={`${setting} ${stone} ${design.size} ${design.engraving}`}
                className="flex items-center gap-2 border-b border-line py-4"
              >
                <button
                  type="button"
                  onClick={() => reopen(design)}
                  className="group flex min-w-0 grow cursor-pointer items-center gap-4 text-left"
                >
                  <span className="size-24 shrink-0 bg-lining">
                    {image && <Image src={image} alt="" width={96} height={96} unoptimized />}
                  </span>
                  <span className="grid min-w-0 gap-0.5">
                    <span className="font-medium underline-offset-4 group-hover:underline">
                      {setting}
                    </span>
                    <span className="text-sm text-muted">{stone}</span>
                    {design.engraving && (
                      <span className="truncate font-display text-sm">{design.engraving}</span>
                    )}
                    <span className="tabular-nums">
                      {texts.price(priceDesign(design, currency).total)}
                    </span>
                  </span>
                </button>
                <Button
                  variant="icon"
                  className="text-muted hover:bg-lining hover:text-ink"
                  aria-label={t("saved.remove", { design: `${setting}, ${stone}` })}
                  onClick={() => removeSaved(design)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
