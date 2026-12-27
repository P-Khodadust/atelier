import { createHash } from "node:crypto";

const TIMEOUT_MS = 8000;

type Email = { from: string; to: string; reply_to: string; subject: string; text: string };

/** Sends one email with Resend. */
export async function sendEmail(apiKey: string, email: Email) {
  const body = JSON.stringify(email);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      // Resend refuses requests without one.
      "User-Agent": "nextjs-server",
      // When a visitor tries again after a lost answer, the same email is not sent twice.
      "Idempotency-Key": createHash("sha256").update(body).digest("hex"),
    },
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Resend answered with status ${response.status}: ${await response.text()}`);
  }
}
