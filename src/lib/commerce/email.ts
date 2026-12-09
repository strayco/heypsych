/**
 * Purchase and recovery emails (Resend REST API). Server only.
 *
 * Sent only when RESEND_API_KEY and COMMERCE_FROM_EMAIL are set, and never
 * under test. A failed send is logged and never blocks fulfillment: the
 * customer also sees their link on the thank-you page, and can recover it.
 * Brand values mirror src/lib/notifications/demo-request-notifier.ts.
 */

const EMAIL = {
  paper: "#FAF9F6",
  surface: "#FFFFFF",
  grouped: "#F3F0EA",
  ink: "#252925",
  secondary: "#565C57",
  tertiary: "#6F746E",
  hairline: "#E7E3DA",
  accent: "#456C7E",
  serif: "Georgia, 'Times New Roman', serif",
  sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
  logo: "https://heypsych.com/images/logo-wordmark.png",
} as const;

export function esc(value: string | undefined | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function emailConfigured(env: Record<string, string | undefined> = process.env): boolean {
  if (env.VITEST || env.NODE_ENV === "test") return false;
  return Boolean(env.RESEND_API_KEY && env.COMMERCE_FROM_EMAIL);
}

export interface ReportLink {
  url: string;
  practiceName: string;
  purchasedAt: string | null;
}

function layout(heading: string, body: string): string {
  return `
  <div style="background:${EMAIL.paper};padding:32px 16px;">
    <div style="max-width:600px;margin:0 auto;">
      <img src="${EMAIL.logo}" width="154" height="34" alt="HeyPsych" style="display:block;margin:0 0 24px;border:0;" />
      <div style="background:${EMAIL.surface};border:1px solid ${EMAIL.hairline};border-radius:16px;padding:28px;font-family:${EMAIL.sans};font-size:15px;line-height:1.6;color:${EMAIL.ink};">
        <h1 style="font-family:${EMAIL.serif};font-weight:400;font-size:26px;line-height:1.2;margin:0 0 16px;color:${EMAIL.ink};">${heading}</h1>
        ${body}
      </div>
      <p style="font-family:${EMAIL.sans};font-size:13px;line-height:1.6;color:${EMAIL.tertiary};margin:16px 4px 0;">
        Keep this email: the link is your access to the report. Questions or a refund: reply, or write to
        <a href="mailto:hello@heypsych.com" style="color:${EMAIL.accent};">hello@heypsych.com</a>.
      </p>
    </div>
  </div>`;
}

function linksHtml(links: ReportLink[]): string {
  return links
    .map(
      (l) => `<div style="background:${EMAIL.grouped};border-radius:12px;padding:14px 18px;margin:12px 0;">
        <p style="margin:0 0 6px;font-weight:600;color:${EMAIL.ink};">${esc(l.practiceName)}${
          l.purchasedAt ? ` <span style="font-weight:400;color:${EMAIL.secondary};">· ${esc(l.purchasedAt.slice(0, 10))}</span>` : ""
        }</p>
        <a href="${esc(l.url)}" style="color:${EMAIL.accent};text-decoration:underline;">Open your Practice Launch Blueprint</a>
      </div>`
    )
    .join("");
}

export function composeAccessEmail(kind: "purchase" | "recovery", links: ReportLink[]): { subject: string; html: string; text: string } {
  const subject = kind === "purchase" ? "Your Practice Launch Blueprint is ready" : "Your Practice Launch Blueprint links";
  const intro =
    kind === "purchase"
      ? "Thank you for your purchase. Your report is ready, and the link below always opens it."
      : "You asked us to resend your report links. Here they are.";
  const html = layout(subject, `<p style="margin:0 0 12px;">${esc(intro)}</p>${linksHtml(links)}`);
  const text = [subject, "", intro, "", ...links.map((l) => `${l.practiceName}: ${l.url}`), "", "Questions or a refund: hello@heypsych.com"].join("\n");
  return { subject, html, text };
}

export async function sendAccessEmail(to: string, kind: "purchase" | "recovery", links: ReportLink[]): Promise<boolean> {
  if (!emailConfigured() || links.length === 0) return false;
  const { subject, html, text } = composeAccessEmail(kind, links);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.COMMERCE_FROM_EMAIL, to: [to], subject, html, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error("[commerce] access email failed:", response.status);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[commerce] access email failed:", error instanceof Error ? error.message : error);
    return false;
  }
}
