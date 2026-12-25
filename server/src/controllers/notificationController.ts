import type { Request, Response } from 'express';
import { z } from 'zod';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { getActivePushService } from '../services/wicketNotificationService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().trim().url().max(2048),
  keys: z.object({
    p256dh: z.string().trim().min(1).max(512),
    auth: z.string().trim().min(1).max(256)
  }),
  matchId: z.string().trim().min(1).max(100).optional()
});

export const pushUnsubscribeSchema = z.object({
  endpoint: z.string().trim().url().max(2048)
});

export const getNotificationConfigHandler = asyncHandler(async (_req: Request, res: Response) => {
  const config = getActivePushService().getPublicConfig();
  res.status(HTTP_STATUS.OK).json(config);
});

export const subscribePushHandler = asyncHandler(async (req: Request, res: Response) => {
  const input = req.body as z.infer<typeof pushSubscriptionSchema>;
  const saved = await getActivePushService().saveSubscription(input, req.user?.id ?? null);
  res.status(HTTP_STATUS.CREATED).json({
    subscribed: true,
    endpoint: saved.endpoint,
    matchId: saved.matchId
  });
});

export const unsubscribePushHandler = asyncHandler(async (req: Request, res: Response) => {
  const { endpoint } = req.body as z.infer<typeof pushUnsubscribeSchema>;
  const removed = await getActivePushService().removeSubscription(endpoint);
  res.status(HTTP_STATUS.OK).json({ unsubscribed: removed });
});
