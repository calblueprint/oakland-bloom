import "server-only";

type Email = {
  to: { email: string; name?: string };
  subject: string;
  html: string;
  text: string;
};

export function isEmailConfigured() {
  return !!process.env.BREVO_API_KEY && !!process.env.BREVO_SENDER_EMAIL;
}

// sends one email through Brevo's API. throws when it wasn't accepted, without
// the address or key in the message so callers can log it. no retries: a
// timed-out request may still have been sent
export async function sendEmail({ to, subject, html, text }: Email) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  if (!apiKey || !senderEmail) throw new Error("Brevo is not configured");

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: process.env.BREVO_SENDER_NAME || "Oakland Bloom",
        email: senderEmail,
      },
      // Brevo rejects an empty name
      to: [to.name ? { email: to.email, name: to.name } : { email: to.email }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const code = typeof body?.code === "string" ? body.code : "no code";
    throw new Error(`Brevo refused the email: ${response.status} (${code})`);
  }
}
