import { ShoppingBag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { pictureKey, useCartStore } from "@/store/cart-store";
import { useDesignStore } from "@/store/design-store";
import { DesignRow } from "./design-row";
import { ListTrigger } from "./list-trigger";
import { useTexts } from "./use-texts";

function Checkout() {
  const t = useTranslations();
  const texts = useTexts();
  const { total, currency, checkoutUrl } = useCartStore((state) => state.cart);
  const [demoEnded, setDemoEnded] = useState(false);

  return (
    <>
      <p className="flex items-baseline justify-between">
        <span className="text-muted">{t("builder.total")}</span>
        <span className="text-2xl font-medium tracking-[-0.01em] tabular-nums">
          {texts.price(total, currency)}
        </span>
      </p>
      {checkoutUrl ? (
        <a href={checkoutUrl} className={buttonVariants()}>
          {t("cart.checkout")}
        </a>
      ) : (
        <Button onClick={() => setDemoEnded(true)}>{t("cart.checkout")}</Button>
      )}
      <p role="status" className="text-sm text-pretty text-muted empty:hidden">
        {demoEnded && t("cart.demo")}
      </p>
    </>
  );
}

export function CartSheet() {
  const t = useTranslations();
  const texts = useTexts();
  const { open, currency } = useDesignStore();
  const { cart, pictures, isOpen, busy, problem, setOpen, load, remove } = useCartStore();
  const count = cart.rings.length;

  // Runs again when the currency changes, because the shop sets the prices.
  useEffect(() => void load(currency), [load, currency]);

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(willOpen) => {
        setOpen(willOpen);
        // Another tab may have changed the cart, or the order may be done.
        if (willOpen) void load(currency);
      }}
    >
      <ListTrigger icon={ShoppingBag} label={t("cart.count", { count })} count={count} />
      <SheetContent
        title={t("cart.title")}
        closeLabel={t("builder.close")}
        footer={count > 0 && <Checkout />}
      >
        {problem && (
          <p role="alert" className="mt-4 border-l-2 border-ink pl-4 text-pretty">
            {t(`cart.${problem}`)}
          </p>
        )}
        {count === 0 && !problem && <p className="pt-6 text-muted">{t("cart.empty")}</p>}
        <ul>
          {cart.rings.map(({ id, design, price }) => (
            <DesignRow
              key={id}
              design={design}
              image={pictures[pictureKey(design)]}
              price={texts.price(price, cart.currency)}
              disabled={busy}
              onOpen={() => {
                open(design);
                setOpen(false);
              }}
              onRemove={() => remove(id, currency)}
            />
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
