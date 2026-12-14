import type { NextFunction, Request, Response } from 'express';
import type { AppConfig } from '../config';
import { getBannedUser, isEnvAdmin } from '../services/adminService';
import { InitDataError, verifyTelegramInitData, type VerifiedTelegramUser } from '../services/telegramAuth';
import { upsertUser } from '../services/userService';
import { logger } from '../services/logger';
import { TEXTS } from '../texts';

export interface AuthenticatedUser extends VerifiedTelegramUser {
  isAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      tgUser?: AuthenticatedUser;
    }
  }
}

export function createTelegramAuthMiddleware(config: AppConfig) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const headerInitData = req.header('x-telegram-init-data');
      const authHeader = req.header('authorization');
      const rawInitData =
        headerInitData ||
        (authHeader && authHeader.startsWith('tma ') ? authHeader.slice(4) : '');

      const verified = verifyTelegramInitData(rawInitData, config.botToken);

      const banned = await getBannedUser(verified.user.id);
      if (banned) {
        res.status(403).json({
          error: TEXTS.bannedUser(banned.reason).replace(/<[^>]+>/g, ''),
          banned: true,
        });
        return;
      }

      await upsertUser({
        id: verified.user.id,
        username: verified.user.username ?? null,
        firstName: verified.user.firstName,
      });

      const isAdmin = isEnvAdmin(verified.user.id, config.adminIds);
      req.tgUser = {
        ...verified.user,
        isAdmin,
      };
      if (req.path === '/me') {
        logger.info('Mini App profile authenticated', {
          userId: verified.user.id.toString(),
          isAdmin,
        });
      }

      next();
    } catch (err) {
      if (err instanceof InitDataError) {
        logger.warn('Mini App Telegram authentication rejected', {
          path: req.path,
          status: err.statusCode,
          reason: err.message,
        });
        res.status(err.statusCode).json({ error: TEXTS.miniApp.authRequired, detail: err.message });
        return;
      }
      next(err);
    }
  };
}

export function createAdminOnlyApiMiddleware(config: AppConfig) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.tgUser;
    if (!user || !isEnvAdmin(user.id, config.adminIds)) {
      logger.warn('Blocked non-admin Mini App API request', {
        path: req.path,
        userId: user?.id.toString() ?? null,
      });
      res.status(403).json({ error: TEXTS.miniApp.forbiddenAdmin });
      return;
    }
    next();
  };
}
