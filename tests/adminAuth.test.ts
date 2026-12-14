import type { Request, Response, NextFunction } from 'express';
import { describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '../src/config';
import { createAdminOnlyApiMiddleware } from '../src/api/middleware';

const config: AppConfig = {
  botToken: 'test-token',
  adminIds: [123456789n],
  databaseUrl: 'postgresql://localhost/kinozal',
  port: 3000,
  useWebhook: false,
  rateLimitMs: 1000,
  broadcastBatchSize: 25,
  broadcastDelayMs: 1000,
  pageSize: 12,
};

function responseStub() {
  const res = {
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockReturnValue(res);
  return res as unknown as Response & typeof res;
}

describe('server-side admin authorization', () => {
  it('returns 403 for a verified non-admin user', () => {
    const middleware = createAdminOnlyApiMiddleware(config);
    const req = { tgUser: { id: 987654321n, isAdmin: false } } as Request;
    const res = responseStub();
    const next = vi.fn() as NextFunction;

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: expect.any(String) });
    expect(next).not.toHaveBeenCalled();
  });

  it('allows only a user ID in ADMIN_IDS', () => {
    const middleware = createAdminOnlyApiMiddleware(config);
    const req = { tgUser: { id: 123456789n, isAdmin: true } } as Request;
    const res = responseStub();
    const next = vi.fn() as NextFunction;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });
});
