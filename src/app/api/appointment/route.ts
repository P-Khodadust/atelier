import { getFormatter, getTranslations } from "next-intl/server";
import { getPathname } from "@/i18n/navigation";
import { type AppointmentResult, appointmentSchema } from "@/lib/appointment/appointment";
import { sendEmail } from "@/lib/appointment/send-email";
import { describeDesign, localeSchema } from "@/lib/describe-design";
import { designSchema, designToParams } from "@/lib/design";

/** Only reaches the address of the Resend account itself, which is enough for a first test. */
const TEST_SENDER = "Atelier <onboarding@resend.dev>";

const answer = (result: AppointmentResult) =>
  Response.json(result, { status: result === "failed" ? 500 : 200 });

/**
 * Emails the request to the boutique, in the customer's language. Anyone can call this address,
 * so each value is checked again. It has an address of its own so that the host can limit it.
 *
 * shortcut: the limit per visitor is a firewall rule at the host, see "Deploy" in the README.
 */
export async function POST(request: Request) {
  try {
    // Only this website may ask, because the link in the email starts with this address.
    const origin = new URL(request.headers.get("origin") ?? "");
    if (origin.host !== request.headers.get("host")) throw new Error("Sent by another website.");

    const body = await request.json();
    const { name, email, date } = appointmentSchema.parse(body.request);
    const ring = designSchema.parse(body.design);
    const locale = localeSchema.parse(body.locale);
    const { RESEND_API_KEY: apiKey, BOUTIQUE_EMAIL: to, SENDER_EMAIL: from } = process.env;
    if (!apiKey || !to) return answer("demo");

    const t = await getTranslations({ locale, namespace: "appointment" });
    const format = await getFormatter({ locale });
    const day = format.dateTime(new Date(date), { dateStyle: "full", timeZone: "UTC" });
    const details = Object.entries(await describeDesign(ring, locale));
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
    return answer("sent");
  } catch (error) {
    console.error("The appointment request failed.", error);
    return answer("failed");
  }
}
