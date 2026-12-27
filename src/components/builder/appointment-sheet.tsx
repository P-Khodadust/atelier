import { Form } from "@base-ui/react/form";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { TextField } from "@/components/ui/text-field";
import {
  type AppointmentField,
  type AppointmentResult,
  appointmentSchema,
  bookableDays,
} from "@/lib/appointment/appointment";
import { useDesignStore } from "@/store/design-store";
import { useTexts } from "./use-texts";

async function book(body: object): Promise<AppointmentResult> {
  try {
    const response = await fetch("/api/appointment", { method: "POST", body: JSON.stringify(body) });
    return response.ok ? await response.json() : "failed";
  } catch {
    // The visitor is offline.
    return "failed";
  }
}

const focus = (element: HTMLElement | null) => element?.focus();

/** The form is gone after sending, so screen readers continue from this text. */
function Done({ email }: { email?: string }) {
  const t = useTranslations("appointment");
  return (
    <div ref={focus} tabIndex={-1} className="grid gap-2 pt-6 outline-none">
      <p className="text-lg font-semibold">{t(email ? "sent" : "notSent")}</p>
      <p className="text-pretty wrap-anywhere text-muted">{email ? t("sentNote", { email }) : t("demo")}</p>
    </div>
  );
}

function AppointmentForm() {
  const t = useTranslations();
  const texts = useTexts();
  const locale = useLocale();
  const design = useDesignStore((state) => state.design);
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<AppointmentResult>();
  const [busy, startSending] = useTransition();
  const field = (name: AppointmentField) => ({
    name,
    label: t(`appointment.${name}`),
    hint: t(`appointment.hint.${name}`),
    isValid: (value: unknown) => appointmentSchema.shape[name].safeParse(value).success,
  });

  if (result === "sent") return <Done email={email} />;
  if (result === "demo") return <Done />;
  return (
    <Form
      className="grid gap-6 pt-6"
      onFormSubmit={(values) =>
        startSending(async () => setResult(await book({ request: values, design, locale })))
      }
    >
      <p className="text-pretty">
        {t("appointment.design")}{" "}
        <span className="text-muted">
          {t(`metal.${design.metal}`)}, {t(`style.${design.style}`)}, {texts.stone(design)}
        </span>
      </p>
      <TextField {...field("name")} autoComplete="name" maxLength={80} />
      <TextField
        {...field("email")}
        type="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <TextField {...field("date")} type="date" {...bookableDays()} />
      <p className="text-sm text-pretty text-muted">{t("appointment.privacy")}</p>
      {result === "failed" && !busy && (
        <p role="alert" className="border-l-2 border-ink pl-4 text-pretty">
          {t("appointment.failed")}
        </p>
      )}
      <Button type="submit" disabled={busy} focusableWhenDisabled>
        {t("appointment.send")}
      </Button>
    </Form>
  );
}

export function AppointmentSheet() {
  const t = useTranslations();
  return (
    <Sheet>
      <SheetTrigger render={<Button variant="quiet" />}>{t("appointment.open")}</SheetTrigger>
      <SheetContent title={t("appointment.title")} closeLabel={t("builder.close")}>
        <AppointmentForm />
      </SheetContent>
    </Sheet>
  );
}
