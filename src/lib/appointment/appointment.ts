import { z } from "zod";

const DAY_MS = 24 * 60 * 60 * 1000;
const LAST_DAY = 180;

/** A calendar day such as 2027-01-31. These also compare correctly as text. */
const day = (daysFromNow: number, minutesBehindUtc = 0) =>
  new Date(Date.now() - minutesBehindUtc * 60_000 + daysFromNow * DAY_MS)
    .toISOString()
    .slice(0, 10);

/** The days a visitor can choose: from their tomorrow on, for about six months. */
export function bookableDays() {
  const offset = new Date().getTimezoneOffset();
  return { min: day(1, offset), max: day(LAST_DAY, offset) };
}

export const appointmentSchema = z.object({
  name: z
    .string()
    .transform((name) => name.replace(/\s+/g, " ").trim())
    .pipe(z.string().min(1).max(80)),
  email: z.string().trim().pipe(z.email().max(254)),
  // The server does not know the visitor's time zone, so it allows one day more on each side.
  date: z.iso.date().refine((date) => date >= day(0) && date <= day(LAST_DAY + 1)),
});

export type AppointmentField = keyof z.infer<typeof appointmentSchema>;

/** "demo" means that no email account is connected, so nothing was sent. */
export type AppointmentResult = "sent" | "demo" | "failed";
