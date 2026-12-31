/** @jest-environment node */
import { createClient } from 'redis';
import { getRedisClient } from './redis';
jest.mock('server-only', () => ({}));
jest.mock('redis', () => ({ createClient: jest.fn() }));
jest.mock('./observability/server-logger', () => ({
  writeServerLog: jest.fn(),
}));
jest.mock('./config/server-env', () => ({
  getServerEnv: () => ({ REDIS_URL: 'redis://localhost:6380' }),
}));
afterEach(() => {
  globalThis.redisClient = undefined;
  globalThis.redisConnectionPromise = undefined;
  jest.useRealTimers();
});
test('bounds shared handshakes and allows recovery without replaying offline commands', async () => {
  jest.useFakeTimers();
  const client = {
    on: jest.fn(),
    isOpen: true,
    connect: jest
      .fn()
      .mockReturnValueOnce(new Promise(() => {}))
      .mockResolvedValueOnce(undefined),
    destroy: jest.fn(),
  };
  jest
    .mocked(createClient)
    .mockReturnValue(client as unknown as ReturnType<typeof createClient>);
  const pending = Promise.allSettled([getRedisClient(), getRedisClient()]);
  await jest.advanceTimersByTimeAsync(3001);
  expect((await pending).map((r) => r.status)).toEqual([
    'rejected',
    'rejected',
  ]);
  expect(client.destroy).toHaveBeenCalledTimes(1);
  expect(createClient).toHaveBeenCalledTimes(1);
  expect(createClient).toHaveBeenCalledWith(
    expect.objectContaining({
      disableOfflineQueue: true,
      socket: expect.objectContaining({ reconnectStrategy: false }),
    }),
  );
  await expect(getRedisClient()).resolves.toBe(client);
  expect(globalThis.redisConnectionPromise).toBeUndefined();
});
