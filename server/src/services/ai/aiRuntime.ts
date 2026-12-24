import { env } from '../../config/env.js';
import { AiService } from './aiService.js';
import { CommentaryWorker } from './commentaryWorker.js';
import { ModerationService } from './moderationService.js';

/**
 * Shared runtime singletons for Phase 6 AI services.
 * Strictly reads API keys from backend `env` — never exposed to frontend.
 */
export const aiService = new AiService(env.ai);
export const moderationService = new ModerationService(aiService);
export const commentaryWorker = new CommentaryWorker(aiService, env.ai.commentaryConcurrency);
