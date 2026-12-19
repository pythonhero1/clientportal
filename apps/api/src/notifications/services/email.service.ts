import { Injectable, Logger } from '@nestjs/common';

export interface PortalEmail {
  to: string;
  subject: string;
  /** Short headline shown in the email. */
  title: string;
  message: string;
  /** Portal path or full URL for the button. */
  link?: string;
  ctaLabel?: string;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Builds a portal URL from a path, keeping it on the portal's own domain. */
export function portalUrl(link?: string): string {
  const base = (process.env.WEB_APP_URL || 'https://portal.oderindestephen.com').replace(/\/+$/, '');
  if (!link) return `${base}/notifications`;
  if (link.startsWith('/') && !link.startsWith('//')) return `${base}${link}`;
  return `${base}/notifications`;
}

export function renderEmail(email: PortalEmail): { html: string; text: string } {
  const url = portalUrl(email.link);
  const cta = email.ctaLabel || 'Open in your portal';
  const title = escapeHtml(email.title);
  const message = escapeHtml(email.message).replace(/\n/g, '<br>');
  const html = `<!doctype html><html><body style="margin:0;background:#f6f8fc;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#17243d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f8fc;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid rgba(25,37,58,.09);border-radius:20px;overflow:hidden">
<tr><td style="padding:24px 28px 0;font-size:15px;font-weight:700">Oderinde <span style="color:#1d47c2">Stephen</span> <span style="color:#6b7690;font-weight:500;font-size:13px">· Client portal</span></td></tr>
<tr><td style="padding:20px 28px 8px"><h1 style="margin:0 0 10px;font-size:20px;line-height:1.3">${title}</h1>
<p style="margin:0;font-size:15px;line-height:1.6;color:#45516b">${message}</p></td></tr>
<tr><td style="padding:20px 28px 28px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#1d47c2;background-image:linear-gradient(100deg,#1d47c2,#4a3fd0);color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:999px">${escapeHtml(cta)}</a></td></tr>
</table>
<p style="max-width:560px;margin:16px auto 0;font-size:12px;line-height:1.5;color:#8a93a8">You’re receiving this because you have an account on Oderinde Stephen’s client portal. Choose which emails you get in <a href="${escapeHtml(portalUrl('/settings'))}" style="color:#6b7690">Profile &amp; security</a>.</p>
</td></tr></table></body></html>`;
  const text = `${email.title}\n\n${email.message}\n\n${cta}: ${url}\n\nManage email preferences: ${portalUrl('/settings')}`;
  return { html, text };
}

/**
 * Sends portal emails through Resend (https://resend.com) when RESEND_API_KEY and
 * EMAIL_FROM are set. Without them it does nothing, so the portal works unchanged.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  isConfigured(): boolean {
    return !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  }

  async send(email: PortalEmail): Promise<boolean> {
    if (!this.isConfigured() || !email.to) return false;
    const { html, text } = renderEmail(email);
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [email.to],
          subject: email.subject,
          html,
          text,
          ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
        }),
      });
      if (!res.ok) {
        this.logger.warn(`Email not sent (${res.status}): ${(await res.text()).slice(0, 200)}`);
        return false;
      }
      return true;
    } catch (err: any) {
      this.logger.warn(`Email not sent: ${err?.message || err}`);
      return false;
    }
  }
}
