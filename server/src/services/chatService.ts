import { Types } from 'mongoose';
import type { ChatHistoryResponse, ChatMessage, User } from '@shared/types';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { ChatMessageModel, toPublicChatMessage } from '../models/ChatMessage.js';
import { MatchModel } from '../models/Match.js';
import { AppError } from '../utils/AppError.js';
import type { ChatMessageBody } from '../utils/validation.js';
import { evaluateChatAchievements } from './achievementService.js';
import { moderationService as defaultModerationService } from './ai/aiRuntime.js';
import type { ModerationService } from './ai/moderationService.js';
import { matchEventBus } from './matchEventBus.js';

const RATE_LIMIT_MAX_MESSAGES = 5;
const RATE_LIMIT_WINDOW_MS = 10_000;
const DUPLICATE_TEXT_WINDOW_MS = 3_000;

let activeModerationService: ModerationService = defaultModerationService;

export function setModerationServiceForTesting(service: ModerationService | null): void {
  activeModerationService = service ?? defaultModerationService;
}

const userTimestamps = new Map<string, number[]>();
const lastUserText = new Map<string, { normalized: string; ts: number }>();

export function resetChatRateLimiters(): void {
  userTimestamps.clear();
  lastUserText.clear();
}

function checkRateLimit(userId: string, nowMs: number): void {
  const existing = userTimestamps.get(userId) ?? [];
  const recent = existing.filter((ts) => nowMs - ts < RATE_LIMIT_WINDOW_MS);

  if (recent.length >= RATE_LIMIT_MAX_MESSAGES) {
    throw new AppError(
      'Rate limit exceeded: maximum 5 messages per 10 seconds',
      HTTP_STATUS.TOO_MANY_REQUESTS,
      'RATE_LIMITED'
    );
  }

  recent.push(nowMs);
  userTimestamps.set(userId, recent);
}

export async function getMatchChatHistory(
  matchId: string,
  limit = 30,
  beforeIso?: string
): Promise<ChatHistoryResponse> {
  const exists = await MatchModel.exists({ _id: matchId });
  if (!exists) {
    throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
  }

  const filter: Record<string, unknown> = { matchId };
  if (beforeIso) {
    filter.createdAt = { $lt: new Date(beforeIso) };
  }

  const docs = await ChatMessageModel.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = docs.length > limit;
  const pageDocs = hasMore ? docs.slice(0, limit) : docs;
  const oldest = pageDocs[pageDocs.length - 1];

  return {
    // Return oldest-to-newest for natural chat rendering
    messages: pageDocs.reverse().map((doc) => toPublicChatMessage(doc)),
    nextCursor: hasMore && oldest ? new Date(oldest.createdAt).toISOString() : null,
    hasMore
  };
}

export async function postMatchChatMessage(
  matchId: string,
  user: User,
  body: ChatMessageBody
): Promise<ChatMessage> {
  const exists = await MatchModel.exists({ _id: matchId });
  if (!exists) {
    throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
  }

  const nowMs = Date.now();
  const normalizedText = body.text.replace(/\s+/g, ' ').trim();
  const userIdObj = new Types.ObjectId(user.id);

  // Idempotent duplicate check via clientMessageId
  if (body.clientMessageId) {
    const existingByClientId = await ChatMessageModel.findOne({
      matchId,
      userId: userIdObj,
      clientMessageId: body.clientMessageId
    }).lean();
    if (existingByClientId) {
      return toPublicChatMessage(existingByClientId);
    }
  }

  checkRateLimit(user.id, nowMs);

  // M5: Hybrid deterministic + AI moderation (fail closed with 503 if AI providers unavailable)
  const moderation = await activeModerationService.moderate(normalizedText);
  if (!moderation.allowed) {
    throw new AppError(
      moderation.reason ?? 'Message rejected by community moderation policy',
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      'MODERATION_REJECTED'
    );
  }

  // Prevent rapid identical spam
  const prev = lastUserText.get(`${matchId}:${user.id}`);
  if (
    prev &&
    prev.normalized === normalizedText.toLowerCase() &&
    nowMs - prev.ts < DUPLICATE_TEXT_WINDOW_MS
  ) {
    throw new AppError(
      'Duplicate message detected. Please wait before sending the same text again.',
      HTTP_STATUS.CONFLICT,
      'DUPLICATE_MESSAGE'
    );
  }
  lastUserText.set(`${matchId}:${user.id}`, {
    normalized: normalizedText.toLowerCase(),
    ts: nowMs
  });

  // Persist in MongoDB BEFORE broadcasting
  let doc;
  try {
    doc = await ChatMessageModel.create({
      matchId,
      userId: userIdObj,
      userName: user.name,
      role: user.role,
      text: normalizedText,
      clientMessageId: body.clientMessageId ?? null,
      createdAt: new Date(nowMs)
    });
  } catch (err) {
    const code = (err as { code?: number }).code;
    if (code === 11000 && body.clientMessageId) {
      const existing = await ChatMessageModel.findOne({
        matchId,
        userId: userIdObj,
        clientMessageId: body.clientMessageId
      }).lean();
      if (existing) return toPublicChatMessage(existing);
    }
    throw err;
  }

  const publicMsg = toPublicChatMessage(doc);

  // Award chat participation badge (idempotent)
  await evaluateChatAchievements(user.id);

  // Broadcast across Redis Pub/Sub + local WebSocket clients
  await matchEventBus.publishChatMessage(publicMsg);

  return publicMsg;
}
