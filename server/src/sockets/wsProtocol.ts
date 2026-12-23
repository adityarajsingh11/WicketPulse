import { z } from 'zod';
import type { WsClientMessage, WsErrorMessage, WsServerMessage } from '@shared/types';

export const wsClientMessageSchema = z.object({
  type: z.literal('ping')
});

const MATCH_ID_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export const wsQueryParamsSchema = z.object({
  matchId: z
    .string({ required_error: 'Query parameter "matchId" is required' })
    .trim()
    .regex(MATCH_ID_REGEX, 'Invalid "matchId" format'),
  since: z
    .string()
    .optional()
    .transform((val) => (val === undefined || val === '' ? 0 : Number(val)))
    .refine((val) => Number.isInteger(val) && val >= 0, {
      message: 'Query parameter "since" must be a non-negative integer'
    }),
  token: z.string().trim().optional()
});

export type WsQueryParams = z.infer<typeof wsQueryParamsSchema>;

export function parseClientMessage(raw: string): WsClientMessage | null {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }

  const parsed = wsClientMessageSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

export function createWsError(
  code: string,
  message: string,
  matchId?: string
): WsErrorMessage {
  return {
    type: 'error',
    code,
    message,
    ...(matchId ? { matchId } : {}),
    ts: new Date().toISOString()
  };
}

export function serializeWsMessage(message: WsServerMessage): string {
  return JSON.stringify(message);
}
