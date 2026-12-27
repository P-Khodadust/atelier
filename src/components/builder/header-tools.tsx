import { cn } from "cn";
import { useLocale, useTranslations } from "next-intl";
import { RadioGroup, RadioText } from "@/components/ui/radio-group";
import { CURRENCIES } from "@/config/options";
import { Link } from "@/i18n/navigation";
import { designToParams } from "@/lib/design";
import { useDesignStore } from "@/store/design-store";
import { CartSheet } from "./cart-sheet";
import { SavedDesigns } from "./saved-designs";

const LANGUAGES = [
  { locale: "en", name: "English" },
  { locale: "de", name: "Deutsch" },
] as const;

/** Currency, language, saved designs and cart. The language links carry the design along. */
export function HeaderTools() {
  const t = useTranslations("builder");
  const current = useLocale();
  const { design, currency, setCurrency } = useDesignStore();
  const query = Object.fromEntries(designToParams(design));

  return (
    <div className="flex text-sm sm:gap-3">
      <RadioGroup
        aria-label={t("currency")}
        value={currency}
        onValueChange={setCurrency}
        className="flex gap-0"
      >
        {CURRENCIES.map((option) => (
          <RadioText key={option} value={option}>
            {option}
          </RadioText>
        ))}
      </RadioGroup>
      <nav aria-label={t("language")} className="flex">
        {LANGUAGES.map(({ locale, name }) => (
          <Link
            key={locale}
            href={{ pathname: "/", query }}
            locale={locale}
            lang={locale}
            scroll={false}
            aria-label={`${locale.toUpperCase()}, ${name}`}
            aria-current={locale === current ? "true" : undefined}
            className={cn(
              "plain-option",
              // Phones only have room for the other language.
              locale === current && "plain-option-selected max-sm:hidden",
            )}
          >
            {locale.toUpperCase()}
          </Link>
        ))}
      </nav>
      <div className="flex">
        <SavedDesigns />
        <CartSheet />
      </div>
    </div>
  );
}
