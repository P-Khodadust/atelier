import { Bookmark } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { priceDesign } from "@/lib/pricing";
import { pictureKey } from "@/store/cart-store";
import { useDesignStore } from "@/store/design-store";
import { DesignRow } from "./design-row";
import { ListTrigger } from "./list-trigger";
import { useTexts } from "./use-texts";

export function SavedDesigns() {
  const t = useTranslations();
  const texts = useTexts();
  const { saved, currency, open, loadSaved, removeSaved } = useDesignStore();
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    loadSaved();
    // Fires when another tab saves or removes a design.
    window.addEventListener("storage", loadSaved);
    return () => window.removeEventListener("storage", loadSaved);
  }, [loadSaved]);

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <ListTrigger
        icon={Bookmark}
        label={t("saved.count", { count: saved.length })}
        count={saved.length}
      />
      <SheetContent title={t("saved.title")} closeLabel={t("builder.close")}>
        {saved.length === 0 && <p className="pt-6 text-muted">{t("saved.empty")}</p>}
        <ul>
          {saved.map(({ design, image }) => (
            <DesignRow
              key={pictureKey(design)}
              design={design}
              image={image}
              price={texts.price(priceDesign(design, currency).total)}
              onOpen={() => {
                open(design);
                setOpen(false);
              }}
              onRemove={() => removeSaved(design)}
            />
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
