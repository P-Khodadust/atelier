import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/appointment/route";
import { appointmentSchema, bookableDays } from "@/lib/appointment/appointment";
import { sendEmail } from "@/lib/appointment/send-email";
import { DEFAULT_DESIGN } from "@/lib/design";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const REQUEST = { name: "Ada Lovelace", email: "ada@example.com", date: "2027-01-31" };
const accepts = (change: Partial<typeof REQUEST>) =>
  appointmentSchema.safeParse({ ...REQUEST, ...change }).success;

describe("appointment request", () => {
  it("needs a name, a full email address and a real date", () => {
    vi.setSystemTime("2027-01-10T12:00:00Z");
    expect(accepts({})).toBe(true);
    expect(accepts({ name: "  " })).toBe(false);
    expect(accepts({ name: "x".repeat(81) })).toBe(false);
    expect(accepts({ email: "ada@example" })).toBe(false);
    expect(accepts({ email: "ada@example.com, eve@example.com" })).toBe(false);
    expect(accepts({ date: "2027-02-30" })).toBe(false);
    expect(accepts({ date: "2027-01-09" })).toBe(false);
    expect(accepts({ date: "2028-01-31" })).toBe(false);
  });

  it("puts a name with line breaks on one line", () => {
    vi.setSystemTime("2027-01-10T12:00:00Z");
    const { name } = appointmentSchema.parse({ ...REQUEST, name: " Ada\r\nBcc: Eve " });
    expect(name).toBe("Ada Bcc: Eve");
  });

  it("accepts the first and last day that the form offers, in every time zone", () => {
    for (const time of ["2027-01-10T00:01:00Z", "2027-01-10T23:59:00Z"]) {
      for (const offset of [-14 * 60, 0, 12 * 60]) {
        vi.setSystemTime(time);
        vi.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(offset);
        const { min, max } = bookableDays();
        expect(accepts({ date: min })).toBe(true);
        expect(accepts({ date: max })).toBe(true);
      }
    }
  });
});

describe("booking", () => {
  const book = (origin: string, design: object = DEFAULT_DESIGN) =>
    POST(
      new Request("https://atelier.test/api/appointment", {
        method: "POST",
        headers: { host: "atelier.test", origin },
        body: JSON.stringify({ request: { ...REQUEST, date: bookableDays().min }, design, locale: "en" }),
      }),
    );

  it("only answers this website, and checks the design again", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await (await book("https://atelier.test")).json()).toBe("demo");
    expect((await book("https://other.test")).status).toBe(500);
    expect((await book("https://atelier.test", { metal: "tin" })).status).toBe(500);
  });
});

describe("sending email", () => {
  const EMAIL = { from: "a@x.test", to: "b@x.test", reply_to: "c@x.test", subject: "s", text: "t" };

  it("uses the same key for the same email, so that a retry is not sent twice", async () => {
    const send = vi.fn<typeof fetch>(async () => Response.json({ id: "1" }));
    vi.stubGlobal("fetch", send);
    await sendEmail("key", EMAIL);
    await sendEmail("key", EMAIL);
    await sendEmail("key", { ...EMAIL, text: "other" });
    const headers = send.mock.calls.map(([, init]) => new Headers(init?.headers));
    const [first, second, other] = headers.map((entry) => entry.get("Idempotency-Key"));
    expect(first).toBe(second);
    expect(other).not.toBe(first);
    expect(headers[0].get("Authorization")).toBe("Bearer key");
  });

  it("fails when Resend refuses the email", async () => {
    vi.stubGlobal("fetch", async () => new Response("domain is not verified", { status: 403 }));
    await expect(sendEmail("key", EMAIL)).rejects.toThrow("403: domain is not verified");
  });
});
