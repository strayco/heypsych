/**
 * Sign-in email (Resend REST API). Server only.
 *
 * Sent only when Resend and a sender are configured, never under test. The
 * link is the only thing in it; the token expires in 15 minutes and works
 * once.
 */

import { emailConfigured, esc } from "@/lib/commerce/email";

export function signInEmailConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return emailConfigured({ ...env, COMMERCE_FROM_EMAIL: env.ACCOUNT_FROM_EMAIL || env.COMMERCE_FROM_EMAIL });
}

export function composeSignInEmail(link: string): { subject: string; html: string; text: string } {
  const subject = "Your HeyPsych sign-in link";
  const text = `Sign in to HeyPsych:\n\n${link}\n\nThe link works once and expires in 15 minutes. If you didn't ask for it, you can ignore this email.`;
  const html = `<!doctype html><html><body style="margin:0;background:#FAF9F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#252925">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="font-family:Georgia,'Times New Roman',serif;font-size:22px;margin:0 0 16px">Sign in to HeyPsych</p>
<p style="font-size:15px;line-height:1.5;margin:0 0 20px">Use this link to sign in. It works once and expires in 15 minutes.</p>
<p style="margin:0 0 24px"><a href="${esc(link)}" style="display:inline-block;background:#252925;color:#FFFFFF;text-decoration:none;padding:12px 20px;border-radius:999px;font-size:15px">Sign in</a></p>
<p style="font-size:13px;color:#565C57;line-height:1.5;margin:0">If you didn't ask for this, you can ignore it. No one can sign in without the link.</p>
</div></body></html>`;
  return { subject, html, text };
}

export async function sendSignInEmail(to: string, link: string): Promise<boolean> {
  if (!signInEmailConfigured()) return false;
  const { subject, html, text } = composeSignInEmail(link);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.ACCOUNT_FROM_EMAIL || process.env.COMMERCE_FROM_EMAIL, to, subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) console.error("[account] sign-in email failed:", response.status);
    return response.ok;
  } catch (error) {
    console.error("[account] sign-in email failed:", error instanceof Error ? error.message : error);
    return false;
  }
}

/** Dev-only: return the link in the API response so local testing needs no email. Never in production. */
export function devLoginLinksEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.ACCOUNT_DEV_LOGIN_LINKS === "true" && env.NODE_ENV !== "production";
}
