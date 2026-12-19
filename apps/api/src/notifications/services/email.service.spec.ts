import { afterEach, describe, expect, it, vi } from 'vitest';
import { EmailService, portalUrl, renderEmail } from './email.service.js';

describe('portal emails', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('only links to the portal itself', () => {
    vi.stubEnv('WEB_APP_URL', 'https://portal.example.com/');
    expect(portalUrl('/invoices')).toBe('https://portal.example.com/invoices');
    expect(portalUrl('https://evil.example.com')).toBe('https://portal.example.com/notifications');
    expect(portalUrl('//evil.example.com')).toBe('https://portal.example.com/notifications');
    expect(portalUrl()).toBe('https://portal.example.com/notifications');
  });

  it('escapes names and messages', () => {
    const { html, text } = renderEmail({
      to: 'a@b.co',
      subject: 's',
      title: '<script>alert(1)</script>',
      message: 'Hi "there" & <b>you</b>',
      link: '/messages',
    });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Hi &quot;there&quot; &amp; &lt;b&gt;you&lt;/b&gt;');
    expect(text).toContain('/messages');
  });

  it('does nothing until Resend is configured', async () => {
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('EMAIL_FROM', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const svc = new EmailService();
    expect(svc.isConfigured()).toBe(false);
    expect(await svc.send({ to: 'a@b.co', subject: 's', title: 't', message: 'm' })).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends through Resend and never throws', async () => {
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.stubEnv('EMAIL_FROM', 'Portal <portal@example.com>');
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    const svc = new EmailService();
    expect(await svc.send({ to: 'a@b.co', subject: 'Hello', title: 't', message: 'm' })).toBe(true);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toMatchObject({ from: 'Portal <portal@example.com>', to: ['a@b.co'], subject: 'Hello' });

    fetchMock.mockRejectedValueOnce(new Error('network down'));
    expect(await svc.send({ to: 'a@b.co', subject: 'Hello', title: 't', message: 'm' })).toBe(false);
  });
});
