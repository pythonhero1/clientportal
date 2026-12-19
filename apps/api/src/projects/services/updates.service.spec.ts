import { describe, expect, it, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { UpdatesService } from './updates.service.js';

const makePrisma = () => ({
  project: { findUnique: vi.fn().mockResolvedValue({ id: 'p1', name: 'Site', memberships: [{ userId: 'c1' }, { userId: 'c2' }] }) },
  projectUpdate: {
    create: vi.fn().mockImplementation(({ data }) => ({ id: 'u1', ...data })),
    findFirst: vi.fn(),
    delete: vi.fn(),
  },
});

describe('UpdatesService', () => {
  it('needs a title and at least one section', async () => {
    const svc = new UpdatesService(makePrisma() as any);
    await expect(svc.create('p1', { title: '  ' } as any, 'owner')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.create('p1', { title: 'Week 1', done: '  ' } as any, 'owner')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('saves trimmed text and notifies every client on the project', async () => {
    const prisma = makePrisma();
    const notifications = { createNotification: vi.fn().mockResolvedValue({}) };
    const svc = new UpdatesService(prisma as any, notifications as any);
    const u = await svc.create('p1', { title: ' Week 1 ', done: ' Homepage ', next: '', needsFromClient: 'Photos' }, 'owner');
    expect(u).toMatchObject({ title: 'Week 1', done: 'Homepage', next: null, needsFromClient: 'Photos' });
    expect(notifications.createNotification).toHaveBeenCalledTimes(2);
    expect(notifications.createNotification.mock.calls[0][1]).toMatchObject({
      title: 'Project update: Week 1',
      link: '/projects/p1',
      message: 'Done: Homepage\n\nNeeded from you: Photos',
    });
  });

  it('only deletes an update that belongs to the project', async () => {
    const prisma = makePrisma();
    prisma.projectUpdate.findFirst.mockResolvedValue(null);
    await expect(new UpdatesService(prisma as any).remove('p1', 'other')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.projectUpdate.delete).not.toHaveBeenCalled();
  });
});
