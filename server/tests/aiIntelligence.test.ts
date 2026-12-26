import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { WsServerMessage } from '../../shared/types/index.js';
import { createApp } from '../src/app.js';
import { loadEnv, type AiConfig } from '../src/config/env.js';
import { setAskAiServiceForTesting } from '../src/controllers/aiController.js';
import { BallEventModel } from '../src/models/BallEvent.js';
import { ChatMessageModel } from '../src/models/ChatMessage.js';
import { InningsSummaryModel } from '../src/models/InningsSummaryDoc.js';
import { MatchModel } from '../src/models/Match.js';
import { UserModel } from '../src/models/User.js';
import { AiService } from '../src/services/ai/aiService.js';
import { askTheMatch, resetAskRateLimiters } from '../src/services/ai/askMatchService.js';
import { CommentaryWorker } from '../src/services/ai/commentaryWorker.js';
import { generateInningsSummary } from '../src/services/ai/inningsSummaryService.js';
import { ModerationService } from '../src/services/ai/moderationService.js';
import { resetChatRateLimiters, setModerationServiceForTesting } from '../src/services/chatService.js';
import { DEMO_MATCH_ID, ensureDemoMatch } from '../src/services/demoFixture.js';
import { stepMatchSimulation } from '../src/services/liveMatchService.js';
import { matchEventBus } from '../src/services/matchEventBus.js';
import { WicketPulseWsServer } from '../src/sockets/wsServer.js';

const baseAiConfig: AiConfig = {
  geminiApiKey: 'fake-gemini-key-for-unit-tests',
  geminiModelLight: 'gemini-3.5-flash-lite',
  geminiModelAdvanced: 'gemini-3.6-flash',
  groqApiKey: 'fake-groq-key-for-unit-tests',
  groqModelLight: 'openai/gpt-oss-20b',
  groqModelAdvanced: 'openai/gpt-oss-120b',
  timeoutMs: 2000,
  maxRetries: 1,
  commentaryConcurrency: 2
};

const testEnv = loadEnv({
  NODE_ENV: 'test',
  PORT: '5000',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: 'test-only-phase6-ai-jwt-secret-key-1234567890',
  JWT_EXPIRES_IN: '1h',
  DEMO_SIM_AUTOSTART: 'false'
});

function createWsCollector(url: string) {
  const socket = new WebSocket(url);
  const messages: WsServerMessage[] = [];
  const waiters: Array<{
    predicate: (m: WsServerMessage) => boolean;
    resolve: (m: WsServerMessage) => void;
    timer: NodeJS.Timeout;
  }> = [];

  socket.on('message', (data) => {
    const msg = JSON.parse(data.toString('utf8')) as WsServerMessage;
    messages.push(msg);
    for (let i = waiters.length - 1; i >= 0; i--) {
      const w = waiters[i]!;
      if (w.predicate(msg)) {
        clearTimeout(w.timer);
        waiters.splice(i, 1);
        w.resolve(msg);
      }
    }
  });

  return {
    messages,
    waitForMessage: (predicate: (m: WsServerMessage) => boolean, timeoutMs = 4000) => {
      const found = messages.find(predicate);
      if (found) return Promise.resolve(found);
      return new Promise<WsServerMessage>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error(`WS timeout. Received: ${JSON.stringify(messages)}`)),
          timeoutMs
        );
        waiters.push({ predicate, resolve, timer });
      });
    },
    close: () =>
      new Promise<void>((resolve) => {
        if (socket.readyState === WebSocket.CLOSED) return resolve();
        socket.once('close', () => resolve());
        socket.close(1000, 'done');
      })
  };
}

describe('Phase 6: AI Intelligence Integration', () => {
  let mongod: MongoMemoryServer;
  let httpServer: http.Server;
  let wsServer: WicketPulseWsServer;
  let baseUrl = '';
  let baseWsUrl = '';

  async function signupFan(email = 'ai-fan@wp.test'): Promise<{ token: string; id: string }> {
    const res = await request(baseUrl).post('/api/auth/signup').send({
      name: 'AI Fan',
      email,
      password: 'StrongPassword123!'
    });
    return { token: res.body.token as string, id: res.body.user.id as string };
  }

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await Promise.all([
      UserModel.init(),
      MatchModel.init(),
      BallEventModel.init(),
      ChatMessageModel.init(),
      InningsSummaryModel.init()
    ]);

    const app = createApp(testEnv);
    httpServer = http.createServer(app);
    wsServer = new WicketPulseWsServer(httpServer, { env: testEnv, eventBus: matchEventBus });
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const port = (httpServer.address() as AddressInfo).port;
    baseUrl = `http://localhost:${port}`;
    baseWsUrl = `ws://localhost:${port}/ws`;
  }, 60000);

  afterAll(async () => {
    setModerationServiceForTesting(null);
    setAskAiServiceForTesting(null);
    matchEventBus.clear();
    await wsServer.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await mongoose.disconnect();
    await mongod.stop();
  });

  beforeEach(async () => {
    resetChatRateLimiters();
    resetAskRateLimiters();
    setModerationServiceForTesting(null);
    setAskAiServiceForTesting(null);
    await Promise.all([
      UserModel.deleteMany({}),
      MatchModel.deleteMany({}),
      BallEventModel.deleteMany({}),
      ChatMessageModel.deleteMany({}),
      InningsSummaryModel.deleteMany({})
    ]);
  });

  it('routes light/advanced models to Gemini primary, falls back to Groq on 429, and tracks usage', async () => {
    const seenModels: string[] = [];
    const ai = new AiService(
      { ...baseAiConfig, maxRetries: 0 },
      {
        geminiExecutor: async ({ model }) => {
          seenModels.push(`gemini:${model}`);
          if (seenModels.length === 1) {
            return {
              text: 'Crisp single rotated to mid-on.',
              usage: { promptTokens: 40, completionTokens: 10, totalTokens: 50 }
            };
          }
          const err = new Error('429 RESOURCE_EXHAUSTED');
          (err as { status?: number }).status = 429;
          throw err;
        },
        groqExecutor: async ({ model }) => {
          seenModels.push(`groq:${model}`);
          return {
            text: 'Backup Groq response.',
            usage: { promptTokens: 30, completionTokens: 8, totalTokens: 38 }
          };
        }
      }
    );

    const lightRes = await ai.generate({
      task: 'commentary',
      tier: 'light',
      systemInstruction: 'sys',
      prompt: 'prompt'
    });
    expect(lightRes.provider).toBe('gemini');
    expect(lightRes.model).toBe('gemini-3.5-flash-lite');

    const advancedRes = await ai.generate({
      task: 'innings_summary',
      tier: 'advanced',
      systemInstruction: 'sys',
      prompt: 'prompt'
    });
    expect(advancedRes.provider).toBe('groq');
    expect(advancedRes.model).toBe('openai/gpt-oss-120b');

    const snapshot = ai.getUsageSnapshot();
    expect(snapshot.providers.gemini.rpm).toBe(2);
    expect(snapshot.providers.gemini.rateLimitHits).toBe(1);
    expect(snapshot.providers.gemini.circuitState).toBe('OPEN');
    expect(snapshot.providers.gemini.totalTokens).toBe(50);
    expect(snapshot.providers.groq.totalTokens).toBe(38);
    expect(snapshot.totalFallbacks).toBe(1);
  });

  it('enforces M5 hybrid AI moderation: allows safe messages when providers are unavailable, blocks abusive messages (422), and caches verdicts', async () => {
    await ensureDemoMatch();
    const fan = await signupFan();

    // 1. Both AI providers unavailable -> fail open for safe messages
    const downAi = new AiService({
      ...baseAiConfig,
      geminiApiKey: '',
      groqApiKey: ''
    });
    setModerationServiceForTesting(new ModerationService(downAi));

    const failOpen = await request(baseUrl)
      .post(`/api/matches/${DEMO_MATCH_ID}/chat`)
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ text: 'Hello everyone!' });
    expect(failOpen.status).toBe(201);
    expect(await ChatMessageModel.countDocuments({ matchId: DEMO_MATCH_ID })).toBe(1);

    // 2. AI moderation rejects inappropriate message (422) & approves safe message (201) with cache
    let aiCalls = 0;
    const modAi = new AiService(
      { ...baseAiConfig, maxRetries: 0 },
      {
        geminiExecutor: async ({ request: req }) => {
          aiCalls += 1;
          const payload = JSON.parse(req.prompt) as { message: string };
          if (payload.message.includes('toxic')) {
            return { text: JSON.stringify({ allowed: false, reason: 'Harassment detected' }) };
          }
          return { text: JSON.stringify({ allowed: true, reason: 'Clean message' }) };
        }
      }
    );
    setModerationServiceForTesting(new ModerationService(modAi));

    const blocked = await request(baseUrl)
      .post(`/api/matches/${DEMO_MATCH_ID}/chat`)
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ text: 'super toxic comment' });
    expect(blocked.status).toBe(422);
    expect(blocked.body.code).toBe('MODERATION_REJECTED');
    expect(await ChatMessageModel.countDocuments({ matchId: DEMO_MATCH_ID })).toBe(1);

    const allowed = await request(baseUrl)
      .post(`/api/matches/${DEMO_MATCH_ID}/chat`)
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ text: 'What a cover drive!' });
    expect(allowed.status).toBe(201);
    expect(await ChatMessageModel.countDocuments({ matchId: DEMO_MATCH_ID })).toBe(2);
    const callsAfterFirst = aiCalls;

    // Duplicate verdict served from cache without calling Gemini again
    const allowedCached = await request(baseUrl)
      .post(`/api/matches/${DEMO_MATCH_ID}/chat`)
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ text: 'What a cover drive!  ' });
    // Either duplicate-message 409 or cache hit 201 — both avoid calling Gemini again
    expect([201, 409]).toContain(allowedCached.status);
    expect(aiCalls).toBe(callsAfterFirst);
  });

  it('generates async one-line commentary (M6-A), deduplicates, persists, broadcasts over WS, and tags fallback clearly', async () => {
    await ensureDemoMatch();
    const { ballEvent } = await stepMatchSimulation(DEMO_MATCH_ID, {
      delivery: { runsBat: 4, extraType: 'NONE' }
    });

    const client = createWsCollector(`${baseWsUrl}?matchId=${DEMO_MATCH_ID}&since=0`);
    await client.waitForMessage((m) => m.type === 'replay_complete');

    // Case 1: AI succeeds on retry -> persists & broadcasts with isAiGenerated: true
    let attempts = 0;
    const retryAi = new AiService(
      { ...baseAiConfig, maxRetries: 1 },
      {
        retryBaseDelayMs: 5,
        geminiExecutor: async () => {
          attempts += 1;
          if (attempts === 1) throw new Error('Transient 500');
          return { text: 'Cracking drive through extra cover for four!\nExtra line stripped.' };
        }
      }
    );

    const worker = new CommentaryWorker(retryAi, 1);
    try {
      expect(worker.enqueue(ballEvent)).toBe(true);
      // Duplicate enqueue ignored
      expect(worker.enqueue(ballEvent)).toBe(false);

      const commMsg = await client.waitForMessage((m) => m.type === 'commentary' && m.seq === 1);
      expect(commMsg.type).toBe('commentary');
      if (commMsg.type === 'commentary') {
        expect(commMsg.isAiGenerated).toBe(true);
        expect(commMsg.commentarySource).toBe('gemini');
        expect(commMsg.commentary).not.toContain('\n');
      }

      const persisted = await BallEventModel.findOne({ matchId: DEMO_MATCH_ID, seq: 1 }).lean();
      expect(persisted?.commentaryStatus).toBe('ready');
      expect(persisted?.isAiGenerated).toBe(true);
      expect(persisted?.commentarySource).toBe('gemini');
    } finally {
      worker.stop();
    }

    // Case 2: Both providers down -> emits deterministic fallback tagged isAiGenerated: false
    const { ballEvent: ball2 } = await stepMatchSimulation(DEMO_MATCH_ID, {
      delivery: { runsBat: 6, extraType: 'NONE' }
    });
    const offlineAi = new AiService({ ...baseAiConfig, geminiApiKey: '', groqApiKey: '' });
    const fallbackWorker = new CommentaryWorker(offlineAi, 1);
    try {
      fallbackWorker.enqueue(ball2);
      const fbMsg = await client.waitForMessage((m) => m.type === 'commentary' && m.seq === 2);
      expect(fbMsg.type).toBe('commentary');
      if (fbMsg.type === 'commentary') {
        expect(fbMsg.isAiGenerated).toBe(false);
        expect(fbMsg.commentarySource).toBe('fallback');
        expect(fbMsg.commentary.toLowerCase()).toContain('six');
      }
    } finally {
      fallbackWorker.stop();
      await client.close();
    }
  });

  it('answers Ask the Match (M6-B) strictly from stored stats with exact { answer } shape and refuses unanswerable prompts', async () => {
    await ensureDemoMatch();
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 4, extraType: 'NONE' } });
    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 6, extraType: 'NONE' } });
    const fan = await signupFan();

    // Unauthenticated rejected (401)
    const unauth = await request(baseUrl)
      .post(`/api/matches/${DEMO_MATCH_ID}/ask`)
      .send({ question: 'Who is the top scorer?' });
    expect(unauth.status).toBe(401);

    // Offline fallback still returns exact { answer } strictly grounded in MongoDB stats
    const offlineAi = new AiService({ ...baseAiConfig, geminiApiKey: '', groqApiKey: '' });
    setAskAiServiceForTesting(offlineAi);

    const topRes = await request(baseUrl)
      .post(`/api/matches/${DEMO_MATCH_ID}/ask`)
      .set('Authorization', `Bearer ${fan.token}`)
      .send({ question: 'Who is the top scorer so far?' });
    expect(topRes.status).toBe(200);
    expect(Object.keys(topRes.body as Record<string, unknown>)).toStrictEqual(['answer']);
    expect(topRes.body.answer).toContain('R. Sharma');
    expect(topRes.body.answer).toContain('10');

    const refuseRes = await askTheMatch(
      DEMO_MATCH_ID,
      fan.id,
      'What is the stadium weather tomorrow?',
      offlineAi
    );
    expect(refuseRes.answer.toLowerCase()).toContain("don't have");
  });

  it('generates persisted AI Innings Summary (G2) with exactly 3 highlights and prevents duplicates', async () => {
    await ensureDemoMatch();
    const emptyAi = new AiService({ ...baseAiConfig, geminiApiKey: '', groqApiKey: '' });

    // No balls yet -> safely returns null without inventing a summary
    const skipped = await generateInningsSummary(DEMO_MATCH_ID, 1, 1, emptyAi);
    expect(skipped).toBeNull();

    await stepMatchSimulation(DEMO_MATCH_ID, { delivery: { runsBat: 4, extraType: 'NONE' } });
    await stepMatchSimulation(DEMO_MATCH_ID, {
      delivery: { runsBat: 0, extraType: 'NONE', wicket: { kind: 'BOWLED' } }
    });

    const summaryAi = new AiService(
      { ...baseAiConfig, maxRetries: 0 },
      {
        geminiExecutor: async () => ({
          text: JSON.stringify({
            summary: 'India scored 4/1 in 0.2 overs with an early wicket.',
            highlights: [
              'R. Sharma hit a crisp boundary for 4.',
              'An early bowled dismissal broke the opening stand.',
              'Australia claimed 1 wicket inside the first over.'
            ]
          })
        })
      }
    );

    const first = await generateInningsSummary(DEMO_MATCH_ID, 1, 1, summaryAi);
    const second = await generateInningsSummary(DEMO_MATCH_ID, 1, 1, summaryAi);

    expect(first).not.toBeNull();
    expect(first?.highlights).toHaveLength(3);
    expect(first?.isAiGenerated).toBe(true);
    expect(second?.id).toBe(first?.id);
    expect(await InningsSummaryModel.countDocuments({ matchId: DEMO_MATCH_ID, cycle: 1, innings: 1 })).toBe(1);

    const apiRes = await request(baseUrl).get(`/api/matches/${DEMO_MATCH_ID}/summaries`);
    expect(apiRes.status).toBe(200);
    expect(apiRes.body.summaries).toHaveLength(1);
    expect(apiRes.body.summaries[0].highlights).toHaveLength(3);
  });

  it('handles Groq gpt-oss response formats, rejects empty/malformed responses, and never counts empty responses as successes', async () => {
    const originalFetch = globalThis.fetch;
    const seenBodies: Array<Record<string, unknown>> = [];

    try {
      // 1. Empty content (e.g. reasoning consumed token budget) must fail and NOT count as success
      globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
        seenBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return new Response(
          JSON.stringify({
            choices: [
              {
                index: 0,
                finish_reason: 'length',
                message: { role: 'assistant', content: '', reasoning: 'internal chain of thought...' }
              }
            ],
            usage: { prompt_tokens: 20, completion_tokens: 120, total_tokens: 140 }
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const groqOnlyAi = new AiService({
        ...baseAiConfig,
        geminiApiKey: '',
        maxRetries: 0
      });

      await expect(
        groqOnlyAi.generate({
          task: 'commentary',
          tier: 'light',
          systemInstruction: 'sys',
          prompt: 'ball'
        })
      ).rejects.toThrow(/All AI providers unavailable/);

      expect(seenBodies[0]?.model).toBe('openai/gpt-oss-20b');
      expect(seenBodies[0]?.reasoning_effort).toBe('low');
      expect(Number(seenBodies[0]?.max_completion_tokens ?? 0)).toBeGreaterThanOrEqual(1024);

      const emptySnap = groqOnlyAi.getUsageSnapshot();
      expect(emptySnap.providers.groq.totalSuccesses).toBe(0);
      expect(emptySnap.providers.groq.totalFailures).toBe(1);

      // 2. Malformed response (missing choices) must fail safely
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ error: { message: 'bad payload' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        })) as typeof fetch;

      await expect(
        groqOnlyAi.generate({
          task: 'ask',
          tier: 'advanced',
          systemInstruction: 'sys',
          prompt: 'who won?'
        })
      ).rejects.toThrow(/All AI providers unavailable/);
      expect(groqOnlyAi.getUsageSnapshot().providers.groq.totalSuccesses).toBe(0);

      // 3. Array content parts on advanced gpt-oss-120b model parse cleanly
      globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
        seenBodies.push(JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>);
        return new Response(
          JSON.stringify({
            choices: [
              {
                index: 0,
                finish_reason: 'stop',
                message: {
                  role: 'assistant',
                  content: [{ type: 'text', text: 'India leads by 12 runs.' }]
                }
              }
            ],
            usage: { prompt_tokens: 30, completion_tokens: 12, total_tokens: 42 }
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }) as typeof fetch;

      const okRes = await groqOnlyAi.generate({
        task: 'ask',
        tier: 'advanced',
        systemInstruction: 'sys',
        prompt: 'status?'
      });
      expect(okRes.provider).toBe('groq');
      expect(okRes.model).toBe('openai/gpt-oss-120b');
      expect(okRes.text).toBe('India leads by 12 runs.');
      expect(groqOnlyAi.getUsageSnapshot().providers.groq.totalSuccesses).toBe(1);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('fails over immediately on Gemini 404, rejects empty Gemini text, and resets circuit breaker on config change', async () => {
    let geminiCalls = 0;
    let shouldReturn404 = true;

    const ai = new AiService(
      {
        ...baseAiConfig,
        geminiModelLight: 'gemini-2.5-flash-lite',
        maxRetries: 2
      },
      {
        retryBaseDelayMs: 5,
        geminiExecutor: async ({ model }) => {
          geminiCalls += 1;
          if (shouldReturn404) {
            const err = new Error(`404 Not Found: ${model}`);
            (err as { status?: number }).status = 404;
            throw err;
          }
          return {
            text: `Recovered on ${model}`,
            usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 }
          };
        },
        groqExecutor: async ({ model }) => ({
          text: `Fallback from ${model}`,
          usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 }
        })
      }
    );

    // 404 is non-retryable: fails over to Groq on 1st attempt without wasting retries
    const first = await ai.generate({
      task: 'commentary',
      tier: 'light',
      systemInstruction: 'sys',
      prompt: 'ball'
    });
    expect(first.provider).toBe('groq');
    expect(geminiCalls).toBe(1);

    // Trigger 2 more failures to trip Gemini circuit breaker to OPEN
    await ai.generate({ task: 'commentary', tier: 'light', systemInstruction: 'sys', prompt: 'ball' });
    await ai.generate({ task: 'commentary', tier: 'light', systemInstruction: 'sys', prompt: 'ball' });
    expect(ai.getUsageSnapshot().providers.gemini.circuitState).toBe('OPEN');

    // Updating provider config (switching to supported gemini-3.5-flash-lite) resets Gemini circuit breaker
    shouldReturn404 = false;
    ai.updateConfig({ geminiModelLight: 'gemini-3.5-flash-lite' });
    expect(ai.getUsageSnapshot().providers.gemini.circuitState).toBe('CLOSED');

    const recovered = await ai.generate({
      task: 'commentary',
      tier: 'light',
      systemInstruction: 'sys',
      prompt: 'ball'
    });
    expect(recovered.provider).toBe('gemini');
    expect(recovered.model).toBe('gemini-3.5-flash-lite');
    expect(recovered.text).toBe('Recovered on gemini-3.5-flash-lite');

    // Empty executor output must NOT be counted as a successful generation
    const emptyGeminiAi = new AiService(
      { ...baseAiConfig, groqApiKey: '', maxRetries: 0 },
      { geminiExecutor: async () => ({ text: '   ' }) }
    );
    await expect(
      emptyGeminiAi.generate({
        task: 'commentary',
        tier: 'light',
        systemInstruction: 'sys',
        prompt: 'ball'
      })
    ).rejects.toThrow(/All AI providers unavailable/);
    expect(emptyGeminiAi.getUsageSnapshot().providers.gemini.totalSuccesses).toBe(0);
    expect(emptyGeminiAi.getUsageSnapshot().providers.gemini.totalFailures).toBe(1);
  });
});
