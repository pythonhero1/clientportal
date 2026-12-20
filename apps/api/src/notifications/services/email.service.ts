import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

export interface PortalEmail {
  to: string;
  subject: string;
  /** Short headline shown in the email. */
  title: string;
  message: string;
  /** Portal path or full URL for the button. */
  link?: string;
  ctaLabel?: string;
  /** Account notices (paused, closed, not approved) get a footer without the preferences link. */
  accountNotice?: boolean;
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Builds a portal URL from a path, keeping it on the portal's own domain. */
export function portalUrl(link?: string): string {
  const base = (process.env.WEB_APP_URL || 'https://portal.oderindestephen.com').replace(/\/+$/, '');
  if (!link) return `${base}/notifications`;
  if (link.startsWith('/') && !link.startsWith('//')) return `${base}${link}`;
  // The main website is the only outside address an email may link to.
  if (/^https:\/\/(www\.)?oderindestephen\.com(\/|$)/.test(link)) return link;
  return `${base}/notifications`;
}

export function renderEmail(email: PortalEmail): { html: string; text: string } {
  const url = portalUrl(email.link);
  const cta = email.ctaLabel || 'Open in your portal';
  const title = escapeHtml(email.title);
  const message = escapeHtml(email.message).replace(/\n/g, '<br>');
  const footer = email.accountNotice
    ? 'You’re receiving this because of a change to your account on Oderinde Stephen’s client portal.'
    : `You’re receiving this because you have an account on Oderinde Stephen’s client portal. Choose which emails you get in <a href="${escapeHtml(portalUrl('/settings'))}" style="color:#6b7690">Profile &amp; security</a>.`;
  const html = `<!doctype html><html><body style="margin:0;background:#f6f8fc;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#17243d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f8fc;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid rgba(25,37,58,.09);border-radius:20px;overflow:hidden">
<tr><td style="padding:24px 28px 0;font-size:15px;font-weight:700">Oderinde <span style="color:#1d47c2">Stephen</span> <span style="color:#6b7690;font-weight:500;font-size:13px">· Client portal</span></td></tr>
<tr><td style="padding:20px 28px 8px"><h1 style="margin:0 0 10px;font-size:20px;line-height:1.3">${title}</h1>
<p style="margin:0;font-size:15px;line-height:1.6;color:#45516b">${message}</p></td></tr>
<tr><td style="padding:20px 28px 28px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#1d47c2;background-image:linear-gradient(100deg,#1d47c2,#4a3fd0);color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:999px">${escapeHtml(cta)}</a></td></tr>
</table>
<p style="max-width:560px;margin:16px auto 0;font-size:12px;line-height:1.5;color:#8a93a8">${footer}</p>
</td></tr></table></body></html>`;
  const text = `${email.title}\n\n${email.message}\n\n${cta}: ${url}${email.accountNotice ? '' : `\n\nManage email preferences: ${portalUrl('/settings')}`}`;
  return { html, text };
}

/**
 * Sends portal emails through Resend (https://resend.com) when RESEND_API_KEY and
 * EMAIL_FROM are set. Without them it does nothing, so the portal works unchanged.
 */
@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    const s = this.status();
    this.logger.log(s.configured ? `Email delivery is on (from ${s.from})` : 'Email delivery is off: RESEND_API_KEY or EMAIL_FROM is not set');
  }

  isConfigured(): boolean {
    return !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  }

  /** Non-secret facts about the email setup, for the admin's settings page. */
  status() {
    return {
      configured: this.isConfigured(),
      hasApiKey: !!process.env.RESEND_API_KEY,
      from: process.env.EMAIL_FROM || null,
      replyTo: process.env.EMAIL_REPLY_TO || null,
    };
  }

  async send(email: PortalEmail): Promise<boolean> {
    return (await this.sendDetailed(email)).ok;
  }

  /** Sends an email and reports why it failed, so the admin can fix the setup. */
  async sendDetailed(email: PortalEmail): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConfigured()) {
      const missing = [!process.env.RESEND_API_KEY && 'RESEND_API_KEY', !process.env.EMAIL_FROM && 'EMAIL_FROM'].filter(Boolean);
      return { ok: false, error: `Email is switched off: ${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} not set on the API server.` };
    }
    if (!email.to) return { ok: false, error: 'No recipient address.' };
    const { html, text } = renderEmail(email);
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM!.trim(),
          to: [email.to],
          subject: email.subject,
          html,
          text,
          ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO.trim() } : {}),
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        const body = (await res.text()).slice(0, 300);
        let detail = body;
        try {
          detail = JSON.parse(body)?.message || body;
        } catch {}
        this.logger.warn(`Email "${email.subject}" not sent (${res.status}): ${body}`);
        return { ok: false, error: `Resend refused the email (${res.status}): ${detail}` };
      }
      this.logger.log(`Email "${email.subject}" sent`);
      return { ok: true };
    } catch (err: any) {
      this.logger.warn(`Email "${email.subject}" not sent: ${err?.message || err}`);
      return { ok: false, error: `Couldn’t reach Resend: ${err?.message || err}` };
    }
  }
}
