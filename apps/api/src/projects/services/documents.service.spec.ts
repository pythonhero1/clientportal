import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DocumentsService } from './documents.service.js';
import { assertSafeShareLink, linkProvider } from './link-provider.js';

describe('shared project links', () => {
  it('recognises common drives and accepts any https link', () => {
    expect(linkProvider('https://drive.google.com/drive/folders/abc')).toBe('Google Drive');
    expect(linkProvider('https://www.dropbox.com/scl/fo/abc')).toBe('Dropbox');
    expect(linkProvider('https://1drv.ms/f/s!abc')).toBe('OneDrive');
    expect(linkProvider('https://we.tl/t-abc')).toBe('WeTransfer');
    expect(linkProvider('https://example.org/files')).toBe('Link');
    expect(assertSafeShareLink(' https://example.org/files ')).toBe('https://example.org/files');
  });

  it('rejects unsafe links', () => {
    expect(() => assertSafeShareLink('http://drive.google.com/x')).toThrow('https');
    expect(() => assertSafeShareLink('javascript:alert(1)')).toThrow();
    expect(() => assertSafeShareLink('https://user:pass@example.org')).toThrow('username or password');
    expect(() => assertSafeShareLink('not a link')).toThrow();
  });

  describe('deleting', () => {
    const saved = process.env.DATABASE_URL;
    let prisma: any;
    let service: DocumentsService;
    beforeEach(() => {
      process.env.DATABASE_URL = 'postgres://test';
      prisma = {
        driveDocument: {
          findFirst: vi.fn().mockResolvedValue({ id: 'd1', projectId: 'p1', createdById: 'client_a' }),
          delete: vi.fn().mockResolvedValue({}),
        },
      };
      service = new DocumentsService(prisma);
    });
    afterEach(() => {
      process.env.DATABASE_URL = saved;
    });

    const user = (id: string, role: 'Owner' | 'Client') => ({ id, role, email: '', name: '', clerkUserId: '', status: 'ACTIVE', mfaEnforced: false }) as any;

    it('lets a client remove their own link', async () => {
      await expect(service.deleteDocument('p1', 'd1', user('client_a', 'Client'))).resolves.toEqual({ success: true });
    });

    it("stops a client removing someone else's link", async () => {
      await expect(service.deleteDocument('p1', 'd1', user('client_b', 'Client'))).rejects.toThrow('only remove links you added');
      expect(prisma.driveDocument.delete).not.toHaveBeenCalled();
    });

    it('lets Stephen remove any link', async () => {
      await expect(service.deleteDocument('p1', 'd1', user('owner', 'Owner'))).resolves.toEqual({ success: true });
    });
  });
});
