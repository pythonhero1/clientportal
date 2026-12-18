import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaService } from './prisma/prisma.service.js';

describe('AppController', () => {
  let appController: AppController;
  const prisma = { $queryRaw: vi.fn() };

  beforeAll(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });

    it('should return health status ok', () => {
      const health = appController.getHealth();
      expect(health.status).toBe('ok');
      expect(health.timestamp).toBeDefined();
    });
  });

  describe('database health', () => {
    it('runs a query and reports ok', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);
      await expect(appController.getDatabaseHealth()).resolves.toMatchObject({ status: 'ok' });
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    });

    it('reports 503 when the database is unreachable', async () => {
      prisma.$queryRaw.mockRejectedValueOnce(new Error('tenant/user not found'));
      await expect(appController.getDatabaseHealth()).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
  });
});
