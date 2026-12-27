"use server";

import { getFormatter, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { getPathname } from "@/i18n/navigation";
import { describeDesign, localeSchema } from "@/lib/describe-design";
import { designSchema, designToParams } from "@/lib/design";
import { type AppointmentResult, appointmentSchema } from "./appointment";
import { sendEmail } from "./send-email";

/** Only reaches the address of the Resend account itself, which is enough for a first test. */
const TEST_SENDER = "Atelier <onboarding@resend.dev>";

/**
 * Emails the request to the boutique, in the customer's language. Anyone can call this function,
 * so each argument is checked again.
 *
 * shortcut: no limit per visitor, add a rate limit at the host before a shop goes live.
 */
export async function bookAppointment(
  request: unknown,
  design: unknown,
  visitorLocale: unknown,
): Promise<AppointmentResult> {
  try {
    const { name, email, date } = appointmentSchema.parse(request);
    const ring = designSchema.parse(design);
    const locale = localeSchema.parse(visitorLocale);
    const { RESEND_API_KEY: apiKey, BOUTIQUE_EMAIL: to, SENDER_EMAIL: from } = process.env;
    if (!apiKey || !to) return "demo";

    const t = await getTranslations({ locale, namespace: "appointment" });
    const format = await getFormatter({ locale });
    const day = format.dateTime(new Date(date), { dateStyle: "full", timeZone: "UTC" });
    const details = Object.entries(await describeDesign(ring, locale));
    // Next.js only runs this function when the origin is this website.
    const origin = (await headers()).get("origin") ?? "";
    const query = Object.fromEntries(designToParams(ring));
    const link = new URL(getPathname({ href: { pathname: "/", query }, locale }), origin);

    await sendEmail(apiKey, {
      from: from || TEST_SENDER,
      to,
      reply_to: email,
      subject: t("mail.subject", { name, date: day }),
      text: [
        t("mail.intro", { name }),
        `${t("date")}: ${day}\n${t("email")}: ${email}`,
        details.map(([label, value]) => `${label}: ${value}`).join("\n"),
        `${t("mail.design")}\n${link}`,
        t("mail.reply", { name }),
      ].join("\n\n"),
    });
    return "sent";
  } catch (error) {
    console.error("The appointment request failed.", error);
    return "failed";
  }
}
