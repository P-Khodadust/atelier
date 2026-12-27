import { Bookmark, BookmarkCheck, Download, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { designToParams } from "@/lib/design";
import { isSameDesign } from "@/lib/saved-designs";
import { useDesignStore } from "@/store/design-store";

const PHOTO_SIZE = 1600;
const THUMBNAIL_SIZE = 240;

/** Save, share and download, with one line that says how it went. */
export function DesignActions() {
  const t = useTranslations();
  const { design, saved, save, takePhoto } = useDesignStore();
  const [message, setMessage] = useState<"saved" | "notSaved" | "copied" | "notCopied">();
  const isSaved = saved.some((entry) => isSameDesign(entry.design, design));

  const keep = () => {
    const image = takePhoto?.(THUMBNAIL_SIZE, "none").toDataURL("image/webp", 0.85);
    setMessage(save(image) ? "saved" : "notSaved");
  };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}?${designToParams(design)}`;
    // Phones offer the visitor's own apps. On a computer, a copied link is quicker.
    if ("share" in navigator && window.matchMedia("(pointer: coarse)").matches) {
      try {
        return await navigator.share({ title: t("site.title"), url });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("copied");
    } catch {
      setMessage("notCopied");
    }
  };

  const download = () => {
    takePhoto?.(PHOTO_SIZE, "stage").toBlob(
      (photo) => {
        if (!photo) return;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(photo);
        link.download = "atelier-ring.jpg";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      },
      "image/jpeg",
      0.92,
    );
  };

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-3 gap-2">
        <Button variant="tile" onClick={keep}>
          {isSaved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
          {t(isSaved ? "action.saved" : "action.save")}
        </Button>
        <Button variant="tile" onClick={share}>
          <Share2 aria-hidden />
          {t("action.share")}
        </Button>
        <Button variant="tile" onClick={download} disabled={!takePhoto}>
          <Download aria-hidden />
          {t("action.download")}
        </Button>
      </div>
      <p role="status" className="text-sm text-pretty text-muted">
        {message && t(`message.${message}`)}
      </p>
    </div>
  );
}
