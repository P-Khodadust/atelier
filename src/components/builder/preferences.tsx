import { cn } from "cn";
import { useLocale, useTranslations } from "next-intl";
import { RadioGroup, RadioText } from "@/components/ui/radio-group";
import { CURRENCIES } from "@/config/options";
import { Link } from "@/i18n/navigation";
import { designToParams } from "@/lib/design";
import { useDesignStore } from "@/store/design-store";

const LANGUAGES = [
  { locale: "en", name: "English" },
  { locale: "de", name: "Deutsch" },
] as const;

/** Language and currency. The language links carry the design along. */
export function Preferences() {
  const t = useTranslations("builder");
  const current = useLocale();
  const { design, currency, setCurrency } = useDesignStore();
  const query = Object.fromEntries(designToParams(design));

  return (
    <div className="flex gap-3 text-sm">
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
            aria-label={name}
            aria-current={locale === current ? "true" : undefined}
            className={cn("plain-option", locale === current && "plain-option-selected")}
          >
            {locale.toUpperCase()}
          </Link>
        ))}
      </nav>
    </div>
  );
}
