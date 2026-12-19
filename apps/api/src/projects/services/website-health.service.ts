import { Injectable, Logger, NotFoundException, OnApplicationBootstrap, OnModuleDestroy, Optional } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import * as tls from 'node:tls';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationsService } from '../../notifications/services/notifications.service.js';
import { resolvePublicUrl } from './safe-url.js';

const TIMEOUT_MS = 15_000;
const SIX_HOURS = 6 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

export interface CheckResult {
  isUp: boolean;
  statusCode?: number | null;
  responseMs?: number | null;
  sslExpiresAt?: Date | null;
  sslIssuer?: string | null;
  performance?: number | null;
  seo?: number | null;
  accessibility?: number | null;
  error?: string | null;
}

/** Checks client websites: up or down, response time, SSL expiry and Google PageSpeed scores. */
@Injectable()
export class WebsiteHealthService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(WebsiteHealthService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  onApplicationBootstrap() {
    if (!process.env.DATABASE_URL || process.env.NODE_ENV === 'test' || process.env.WEBSITE_CHECKS === 'off') return;
    // Checks run while the API is awake: shortly after start, then every six hours.
    setTimeout(() => void this.checkAllDue(), 60_000).unref();
    this.timer = setInterval(() => void this.checkAllDue(), SIX_HOURS);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Health for every website in a project, for the client and Stephen. */
  async projectHealth(projectId: string) {
    const websites = await this.prisma.website.findMany({ where: { projectId }, orderBy: { createdAt: 'asc' } });
    return Promise.all(websites.map((w) => this.summary(w)));
  }

  /** Every website across all projects, for Stephen's care dashboard. */
  async allHealth() {
    const websites = await this.prisma.website.findMany({
      orderBy: { createdAt: 'asc' },
      include: { project: { select: { id: true, name: true } } },
    });
    return Promise.all(websites.map((w) => this.summary(w)));
  }

  async checkNow(websiteId: string, projectId?: string) {
    const website = await this.prisma.website.findFirst({ where: { id: websiteId, ...(projectId ? { projectId } : {}) } });
    if (!website) throw new NotFoundException('Website not found.');
    await this.runCheck(website, true);
    return this.summary(website);
  }

  async checkAllDue() {
    if (this.running) return;
    this.running = true;
    try {
      const websites = await this.prisma.website.findMany();
      for (const w of websites) {
        const last = await this.prisma.websiteCheck.findFirst({ where: { websiteId: w.id }, orderBy: { checkedAt: 'desc' } });
        if (last && Date.now() - last.checkedAt.getTime() < SIX_HOURS - 5 * 60_000) continue;
        const lastSpeed = await this.prisma.websiteCheck.findFirst({
          where: { websiteId: w.id, performance: { not: null } },
          orderBy: { checkedAt: 'desc' },
          select: { checkedAt: true },
        });
        const wantSpeed = w.environment === 'PRODUCTION' && (!lastSpeed || Date.now() - lastSpeed.checkedAt.getTime() > DAY);
        await this.runCheck(w, wantSpeed).catch((err) => this.logger.warn(`Check failed for ${w.url}: ${err?.message || err}`));
      }
      // Keep 90 days of history.
      await this.prisma.websiteCheck.deleteMany({ where: { checkedAt: { lt: new Date(Date.now() - 90 * DAY) } } });
    } finally {
      this.running = false;
    }
  }

  private async runCheck(website: { id: string; url: string; name: string; projectId: string }, withSpeed: boolean) {
    const previous = await this.prisma.websiteCheck.findFirst({ where: { websiteId: website.id }, orderBy: { checkedAt: 'desc' } });
    const result = await this.check(website.url, withSpeed);
    const saved = await this.prisma.websiteCheck.create({ data: { websiteId: website.id, ...result } });
    await this.alertOnChange(website, previous, saved);
    return saved;
  }

  /** Runs one check. Never throws: problems are recorded on the result. */
  async check(rawUrl: string, withSpeed = false): Promise<CheckResult> {
    let target: { url: URL; address: string };
    try {
      target = await resolvePublicUrl(rawUrl);
    } catch (err: any) {
      const dns = err?.code === 'ENOTFOUND' || err?.code === 'EAI_AGAIN' || err?.code === 'ENODATA';
      return { isUp: false, error: dns ? 'The domain doesn’t point to a website (check the domain and its DNS).' : err.message };
    }

    const result: CheckResult = { isUp: false };
    const started = Date.now();
    try {
      let url = target.url;
      let res: Response | undefined;
      for (let hop = 0; hop < 4; hop++) {
        res = await fetch(url, {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(TIMEOUT_MS),
          headers: { 'User-Agent': 'OderindeStephenPortal-UptimeCheck/1.0' },
        });
        const location = res.headers.get('location');
        if (res.status >= 300 && res.status < 400 && location) {
          url = (await resolvePublicUrl(new URL(location, url).toString())).url;
          continue;
        }
        break;
      }
      result.responseMs = Date.now() - started;
      result.statusCode = res?.status ?? null;
      result.isUp = !!res && res.status < 400;
      if (!result.isUp) result.error = `The site answered with status ${res?.status}.`;
      await res?.body?.cancel().catch(() => {});
    } catch (err: any) {
      result.responseMs = Date.now() - started;
      result.error = err?.name === 'TimeoutError' ? 'The site took too long to respond.' : 'The site could not be reached.';
    }

    if (target.url.protocol === 'https:') {
      const cert = await this.certificate(target.url.hostname, target.address).catch(() => null);
      if (cert) {
        result.sslExpiresAt = cert.expiresAt;
        result.sslIssuer = cert.issuer;
      }
    }

    if (withSpeed && result.isUp) Object.assign(result, await this.pageSpeed(target.url.toString()));
    return result;
  }

  private certificate(hostname: string, address: string): Promise<{ expiresAt: Date; issuer: string | null }> {
    return new Promise((resolve, reject) => {
      const socket = tls.connect({ host: address, port: 443, servername: hostname, timeout: TIMEOUT_MS, rejectUnauthorized: false }, () => {
        const cert = socket.getPeerCertificate();
        socket.end();
        if (!cert?.valid_to) return reject(new Error('No certificate'));
        const issuer = (cert.issuer && (cert.issuer.O || cert.issuer.CN)) || null;
        resolve({ expiresAt: new Date(cert.valid_to), issuer: Array.isArray(issuer) ? issuer[0] : issuer });
      });
      socket.on('error', reject);
      socket.on('timeout', () => {
        socket.destroy();
        reject(new Error('timeout'));
      });
    });
  }

  private async pageSpeed(url: string): Promise<Pick<CheckResult, 'performance' | 'seo' | 'accessibility'>> {
    const qs = new URLSearchParams({ url, strategy: 'mobile' });
    for (const c of ['performance', 'seo', 'accessibility']) qs.append('category', c);
    if (process.env.PAGESPEED_API_KEY) qs.set('key', process.env.PAGESPEED_API_KEY);
    try {
      const res = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${qs}`, { signal: AbortSignal.timeout(90_000) });
      if (!res.ok) return {};
      const data: any = await res.json();
      const score = (k: string) => {
        const v = data?.lighthouseResult?.categories?.[k]?.score;
        return typeof v === 'number' ? Math.round(v * 100) : null;
      };
      return { performance: score('performance'), seo: score('seo'), accessibility: score('accessibility') };
    } catch {
      return {};
    }
  }

  private async summary(w: { id: string; name: string; url: string; environment: string; status: string; projectId: string; project?: { id: string; name: string } }) {
    const since = new Date(Date.now() - 30 * DAY);
    const [latest, speed, total, up] = await Promise.all([
      this.prisma.websiteCheck.findFirst({ where: { websiteId: w.id }, orderBy: { checkedAt: 'desc' } }),
      this.prisma.websiteCheck.findFirst({ where: { websiteId: w.id, performance: { not: null } }, orderBy: { checkedAt: 'desc' } }),
      this.prisma.websiteCheck.count({ where: { websiteId: w.id, checkedAt: { gte: since } } }),
      this.prisma.websiteCheck.count({ where: { websiteId: w.id, checkedAt: { gte: since }, isUp: true } }),
    ]);
    const sslDaysLeft = latest?.sslExpiresAt ? Math.floor((latest.sslExpiresAt.getTime() - Date.now()) / DAY) : null;
    return {
      website: { id: w.id, name: w.name, url: w.url, environment: w.environment, status: w.status, projectId: w.projectId, project: w.project },
      latest,
      uptime30d: total ? Math.round((up / total) * 1000) / 10 : null,
      checks30d: total,
      sslDaysLeft,
      speed: speed ? { performance: speed.performance, seo: speed.seo, accessibility: speed.accessibility, checkedAt: speed.checkedAt } : null,
    };
  }

  private async alertOnChange(
    website: { id: string; name: string; url: string; projectId: string },
    previous: { isUp: boolean; sslExpiresAt: Date | null } | null,
    now: { isUp: boolean; sslExpiresAt: Date | null; error: string | null },
  ) {
    if (!this.notifications) return;
    const link = `/admin/websites`;
    if (previous && previous.isUp && !now.isUp) {
      await this.notifications.createNotificationForOwner({
        type: NotificationType.SYSTEM_ALERT,
        title: `Website down: ${website.name}`,
        message: `${website.url} isn’t responding. ${now.error || ''}`.trim(),
        link,
      }).catch(() => {});
    } else if (previous && !previous.isUp && now.isUp) {
      await this.notifications.createNotificationForOwner({
        type: NotificationType.SYSTEM_ALERT,
        title: `Website back up: ${website.name}`,
        message: `${website.url} is responding again.`,
        link,
      }).catch(() => {});
    }
    const days = (d: Date | null) => (d ? (d.getTime() - Date.now()) / DAY : Infinity);
    if (days(now.sslExpiresAt) <= 14 && days(previous?.sslExpiresAt ?? null) > 14) {
      await this.notifications.createNotificationForOwner({
        type: NotificationType.SYSTEM_ALERT,
        title: `SSL certificate expiring: ${website.name}`,
        message: `The certificate for ${website.url} expires on ${now.sslExpiresAt!.toDateString()}. Renew it so visitors don’t see a security warning.`,
        link,
      }).catch(() => {});
    }
  }
}
