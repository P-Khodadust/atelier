import { Trash2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { type Design, usRingSize } from "@/lib/design";
import { useTexts } from "./use-texts";

type DesignRowProps = {
  design: Design;
  image?: string;
  price: string;
  disabled?: boolean;
  onOpen: () => void;
  onRemove: () => void;
};

/** One ring in a list. Clicking it shows the ring in the builder. */
export function DesignRow({ design, image, price, disabled, onOpen, onRemove }: DesignRowProps) {
  const t = useTranslations();
  const format = useFormatter();
  const texts = useTexts();
  const setting = `${t(`metal.${design.metal}`)}, ${t(`style.${design.style}`)}`;
  const stone = texts.stone(design);

  return (
    <li className="flex items-center gap-2 border-b border-line py-4">
      <button
        type="button"
        onClick={onOpen}
        className="group flex min-w-0 grow cursor-pointer items-center gap-4 text-left"
      >
        <span className="size-24 shrink-0 bg-lining max-[22rem]:size-16">
          {image && <Image src={image} alt="" width={96} height={96} unoptimized />}
        </span>
        <span className="grid min-w-0 gap-0.5">
          <span className="font-medium underline-offset-4 group-hover:underline">{setting}</span>
          <span className="text-sm text-muted">{stone}</span>
          <span className="text-sm text-muted">
            {t("fit.size", { eu: design.size, us: format.number(usRingSize(design.size)) })}
          </span>
          {design.engraving && (
            <span className="font-display text-sm wrap-anywhere">{design.engraving}</span>
          )}
          <span className="tabular-nums">{price}</span>
        </span>
      </button>
      <Button
        variant="icon"
        className="text-muted hover:bg-lining hover:text-ink"
        aria-label={t("builder.remove", { design: `${setting}, ${stone}` })}
        disabled={disabled}
        focusableWhenDisabled
        onClick={onRemove}
      >
        <Trash2 aria-hidden />
      </Button>
    </li>
  );
}
