import { AppController } from './app.controller';
import { PrismaService } from './prisma/prisma.service';

describe('AppController', () => {
  it('health: 503 bez szczegółów, gdy baza nie odpowiada', async () => {
    const $queryRaw = jest.fn().mockResolvedValueOnce([]);
    const controller = new AppController({
      $queryRaw,
    } as unknown as PrismaService);
    await expect(controller.health()).resolves.toEqual({ status: 'ok' });

    $queryRaw.mockRejectedValueOnce(new Error('host=postgres'));
    await expect(controller.health()).rejects.toMatchObject({
      status: 503,
      message: 'Service Unavailable',
    });
  });
});
