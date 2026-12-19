import { describe, expect, it } from 'vitest';
import { isPrivateAddress, resolvePublicUrl } from './safe-url.js';

describe('safe website checks', () => {
  it('spots private and internal addresses', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1']) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ['8.8.8.8', '104.21.3.4', '2606:4700::1']) expect(isPrivateAddress(ip), ip).toBe(false);
  });

  it('refuses internal URLs before any request is made', async () => {
    await expect(resolvePublicUrl('http://localhost:3000')).rejects.toThrow(/public/);
    await expect(resolvePublicUrl('http://169.254.169.254/latest/meta-data')).rejects.toThrow(/public/);
    await expect(resolvePublicUrl('ftp://example.com')).rejects.toThrow(/http/);
    await expect(resolvePublicUrl('https://user:pass@example.com')).rejects.toThrow(/password/);
  });
});
