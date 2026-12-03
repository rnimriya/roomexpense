/**
 * Minimal mail sender. Uses Resend's HTTP API when RESEND_API_KEY is set.
 * Without a key, sending is a no-op (returns false) so flows like password
 * reset degrade honestly instead of pretending an email was sent.
 * Set RESEND_API_KEY and MAIL_FROM in the environment to enable real mail.
 */
export async function sendMail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM || "Rentify <onboarding@resend.dev>";
  if (!apiKey) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        text: params.text,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function isMailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}
