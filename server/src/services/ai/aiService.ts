import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { AiProvider, AiTaskTier, AiUsageSnapshot } from '@shared/types';
import type { AiConfig } from '../../config/env.js';
import { AiUsageTracker, type TokenUsageRecord } from './usageTracker.js';

export interface AiGenerateRequest {
  task: 'moderation' | 'commentary' | 'ask' | 'innings_summary';
  tier: AiTaskTier;
  systemInstruction: string;
  prompt: string;
  jsonMode?: boolean;
  maxOutputTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

export interface AiGenerateResult {
  text: string;
  provider: AiProvider;
  model: string;
  usage?: TokenUsageRecord;
}

export interface ProviderCallContext {
  model: string;
  request: AiGenerateRequest;
  timeoutMs: number;
}

export type ProviderExecutor = (
  ctx: ProviderCallContext
) => Promise<{ text: string; usage?: TokenUsageRecord }>;

export class AiUnavailableError extends Error {
  public readonly reasons: readonly string[];

  constructor(message: string, reasons: readonly string[] = []) {
    super(message);
    this.name = 'AiUnavailableError';
    this.reasons = reasons;
  }
}

interface GroqContentPart {
  type?: string;
  text?: string;
}

interface GroqChoice {
  index?: number;
  finish_reason?: string | null;
  message?: {
    role?: string;
    content?: string | GroqContentPart[] | null;
    refusal?: string | null;
    reasoning?: string | null;
  };
}

interface GroqChatCompletionResponse {
  choices?: GroqChoice[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  error?: {
    message?: string;
    type?: string;
    code?: string;
  };
}

function extractGroqContent(choice: GroqChoice | undefined): string {
  const raw = choice?.message?.content;
  if (typeof raw === 'string') {
    return raw.trim();
  }
  if (Array.isArray(raw)) {
    return raw
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim();
  }
  return '';
}

function isGptOssModel(model: string): boolean {
  return /(?:^|\/)gpt-oss-/i.test(model);
}

function isGemini3Model(model: string): boolean {
  return /^gemini-3/i.test(model);
}

function getProviderFingerprint(config: AiConfig, provider: AiProvider): string {
  if (provider === 'gemini') {
    return `${config.geminiApiKey.length > 0 ? '1' : '0'}:${config.geminiApiKey}:${config.geminiModelLight}:${config.geminiModelAdvanced}`;
  }
  return `${config.groqApiKey.length > 0 ? '1' : '0'}:${config.groqApiKey}:${config.groqModelLight}:${config.groqModelAdvanced}`;
}

function isRateLimitError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const status = (err as { status?: number; statusCode?: number }).status ??
    (err as { statusCode?: number }).statusCode;
  return status === 429 || /\b429\b|rate.?limit|quota|resource_exhausted/i.test(message);
}

function isNonRetryableError(err: unknown): boolean {
  const status = (err as { status?: number; statusCode?: number }).status ??
    (err as { statusCode?: number }).statusCode;
  return status === 400 || status === 401 || status === 403 || status === 404;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${label} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
        timer.unref?.();
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface AiServiceOptions {
  geminiExecutor?: ProviderExecutor;
  groqExecutor?: ProviderExecutor;
  retryBaseDelayMs?: number;
}

/**
 * Centralized, configurable AI orchestration service for WicketPulse:
 * - Primary: Google Gemini (`@google/genai`) — Flash-Lite for light tasks, Flash for advanced tasks
 * - Backup: Groq (OpenAI-compatible REST API) — supported GPT OSS models
 * - Includes timeouts, retries, circuit breaker, fallback tracking, and token/RPM/RPD/TPM telemetry
 * - Never logs API keys or credentials
 */
export class AiService {
  private config: AiConfig;
  private readonly usageTracker: AiUsageTracker;
  private geminiClient: GoogleGenAI | null;
  private readonly hasCustomGeminiExecutor: boolean;
  private readonly geminiExecutor: ProviderExecutor;
  private readonly groqExecutor: ProviderExecutor;
  private readonly retryBaseDelayMs: number;
  private commentaryQueueDepthProvider: () => number = () => 0;

  constructor(config: AiConfig, options: AiServiceOptions = {}) {
    this.config = { ...config };
    this.usageTracker = new AiUsageTracker();
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 250;
    this.hasCustomGeminiExecutor = Boolean(options.geminiExecutor);

    this.geminiClient =
      !this.hasCustomGeminiExecutor && config.geminiApiKey
        ? new GoogleGenAI({ apiKey: config.geminiApiKey })
        : null;

    this.geminiExecutor = options.geminiExecutor ?? ((ctx) => this.executeGemini(ctx));
    this.groqExecutor = options.groqExecutor ?? ((ctx) => this.executeGroq(ctx));
  }

  public updateConfig(next: Partial<AiConfig>): void {
    const prevGeminiFp = getProviderFingerprint(this.config, 'gemini');
    const prevGroqFp = getProviderFingerprint(this.config, 'groq');

    this.config = { ...this.config, ...next };

    const nextGeminiFp = getProviderFingerprint(this.config, 'gemini');
    const nextGroqFp = getProviderFingerprint(this.config, 'groq');

    if (prevGeminiFp !== nextGeminiFp) {
      if (!this.hasCustomGeminiExecutor) {
        this.geminiClient = this.config.geminiApiKey
          ? new GoogleGenAI({ apiKey: this.config.geminiApiKey })
          : null;
      }
      this.usageTracker.resetProvider('gemini');
    }

    if (prevGroqFp !== nextGroqFp) {
      this.usageTracker.resetProvider('groq');
    }
  }

  public resetCircuitBreaker(provider?: AiProvider): void {
    if (provider) {
      this.usageTracker.resetProvider(provider);
      return;
    }
    this.usageTracker.resetProvider('gemini');
    this.usageTracker.resetProvider('groq');
  }

  public setCommentaryQueueDepthProvider(fn: () => number): void {
    this.commentaryQueueDepthProvider = fn;
  }

  public isGeminiConfigured(): boolean {
    return Boolean(this.config.geminiApiKey) || this.geminiExecutor !== undefined && false;
  }

  public isProviderConfigured(provider: AiProvider): boolean {
    return provider === 'gemini'
      ? Boolean(this.config.geminiApiKey)
      : Boolean(this.config.groqApiKey);
  }

  public getModelFor(provider: AiProvider, tier: AiTaskTier): string {
    if (provider === 'gemini') {
      return tier === 'light' ? this.config.geminiModelLight : this.config.geminiModelAdvanced;
    }
    return tier === 'light' ? this.config.groqModelLight : this.config.groqModelAdvanced;
  }

  public getUsageSnapshot(): AiUsageSnapshot {
    return {
      providers: {
        gemini: this.usageTracker.getProviderSnapshot('gemini', Boolean(this.config.geminiApiKey)),
        groq: this.usageTracker.getProviderSnapshot('groq', Boolean(this.config.groqApiKey))
      },
      totalFallbacks: this.usageTracker.getTotalFallbacks(),
      commentaryQueueDepth: this.commentaryQueueDepthProvider()
    };
  }

  public resetMetrics(): void {
    this.usageTracker.reset();
  }

  public recordFallbackUsed(): void {
    this.usageTracker.recordFallback();
  }

  private async executeGemini(
    ctx: ProviderCallContext
  ): Promise<{ text: string; usage?: TokenUsageRecord }> {
    if (!this.geminiClient) {
      throw new Error('Gemini API key is not configured');
    }

    const maxOutputTokens = Math.max(
      ctx.request.maxOutputTokens ?? 256,
      ctx.request.tier === 'advanced' ? 512 : 256
    );
    const thinkingLevel =
      ctx.request.tier === 'light' || ctx.request.jsonMode
        ? ThinkingLevel.MINIMAL
        : ThinkingLevel.LOW;

    const response = await withTimeout(
      this.geminiClient.models.generateContent({
        model: ctx.model,
        contents: ctx.request.prompt,
        config: {
          systemInstruction: ctx.request.systemInstruction,
          maxOutputTokens,
          temperature: ctx.request.temperature ?? 0.3,
          ...(ctx.request.jsonMode ? { responseMimeType: 'application/json' } : {}),
          ...(isGemini3Model(ctx.model) ? { thinkingConfig: { thinkingLevel } } : {})
        }
      }),
      ctx.timeoutMs,
      `Gemini (${ctx.model})`
    );

    const candidateText =
      response.candidates?.[0]?.content?.parts
        ?.map((part) => (typeof part.text === 'string' ? part.text : ''))
        .join('') ?? '';
    const text = (response.text ?? candidateText).trim();
    if (!text) {
      throw new Error(`Gemini (${ctx.model}) returned empty content`);
    }
    if (ctx.request.jsonMode) {
      try {
        JSON.parse(text);
      } catch {
        throw new Error(`Gemini (${ctx.model}) returned malformed JSON`);
      }
    }

    const meta = response.usageMetadata;
    const usage: TokenUsageRecord | undefined = meta
      ? {
          promptTokens: meta.promptTokenCount ?? 0,
          completionTokens: meta.candidatesTokenCount ?? 0,
          totalTokens: meta.totalTokenCount ?? 0
        }
      : undefined;

    return { text, usage };
  }

  private async executeGroq(
    ctx: ProviderCallContext
  ): Promise<{ text: string; usage?: TokenUsageRecord }> {
    if (!this.config.groqApiKey) {
      throw new Error('Groq API key is not configured');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ctx.timeoutMs);
    timer.unref?.();

    const maxCompletionTokens = isGptOssModel(ctx.model)
      ? Math.max(1024, (ctx.request.maxOutputTokens ?? 256) * 4)
      : Math.max(256, ctx.request.maxOutputTokens ?? 256);

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.config.groqApiKey}`,
          'Content-Type': 'application/json'
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: ctx.model,
          messages: [
            { role: 'system', content: ctx.request.systemInstruction },
            { role: 'user', content: ctx.request.prompt }
          ],
          temperature: ctx.request.temperature ?? 0.3,
          max_completion_tokens: maxCompletionTokens,
          ...(isGptOssModel(ctx.model) ? { reasoning_effort: 'low' } : {}),
          ...(ctx.request.jsonMode ? { response_format: { type: 'json_object' } } : {})
        })
      });

      if (!response.ok) {
        const err = new Error(`Groq (${ctx.model}) HTTP ${response.status}`);
        (err as { status?: number }).status = response.status;
        throw err;
      }

      let data: GroqChatCompletionResponse;
      try {
        data = (await response.json()) as GroqChatCompletionResponse;
      } catch {
        throw new Error(`Groq (${ctx.model}) returned non-JSON response`);
      }

      if (!data || typeof data !== 'object' || !Array.isArray(data.choices) || data.choices.length === 0) {
        const apiMsg = data?.error?.message ? `: ${data.error.message}` : '';
        throw new Error(`Groq (${ctx.model}) returned malformed response${apiMsg}`);
      }

      const firstChoice = data.choices[0];
      const content = extractGroqContent(firstChoice);
      if (!content) {
        const finishReason = firstChoice?.finish_reason;
        throw new Error(
          `Groq (${ctx.model}) returned empty content${finishReason ? ` (finish_reason=${finishReason})` : ''}`
        );
      }

      if (ctx.request.jsonMode) {
        try {
          JSON.parse(content);
        } catch {
          throw new Error(`Groq (${ctx.model}) returned malformed JSON`);
        }
      }

      const usage: TokenUsageRecord | undefined = data.usage
        ? {
            promptTokens: data.usage.prompt_tokens ?? 0,
            completionTokens: data.usage.completion_tokens ?? 0,
            totalTokens: data.usage.total_tokens ?? 0
          }
        : undefined;

      return { text: content, usage };
    } finally {
      clearTimeout(timer);
    }
  }

  private async tryProvider(
    provider: AiProvider,
    request: AiGenerateRequest
  ): Promise<{ result: AiGenerateResult | null; reason?: string }> {
    if (!this.isProviderConfigured(provider)) {
      return { result: null, reason: `${provider}: not configured` };
    }

    if (!this.usageTracker.canAttempt(provider)) {
      return { result: null, reason: `${provider}: circuit open` };
    }

    const model = this.getModelFor(provider, request.tier);
    const executor = provider === 'gemini' ? this.geminiExecutor : this.groqExecutor;
    const timeoutMs = request.timeoutMs ?? this.config.timeoutMs;
    const maxAttempts = Math.max(1, this.config.maxRetries + 1);

    let lastReason = `${provider}: unknown error`;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      this.usageTracker.recordAttempt(provider);
      try {
        const output = await executor({ model, request, timeoutMs });
        const trimmedText = output.text.trim();
        if (!trimmedText) {
          throw new Error(`${provider} (${model}) returned empty content`);
        }
        this.usageTracker.recordSuccess(provider, output.usage);
        return {
          result: {
            text: trimmedText,
            provider,
            model,
            usage: output.usage
          }
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const rateLimited = isRateLimitError(err);
        this.usageTracker.recordFailure(provider, message, rateLimited);
        lastReason = `${provider} (${model}): ${message}`;

        // Do not retry non-retryable client errors or rate limits — fail over immediately
        if (rateLimited || isNonRetryableError(err) || attempt === maxAttempts) {
          break;
        }

        const backoff = this.retryBaseDelayMs * Math.pow(2, attempt - 1);
        await sleep(backoff);
      }
    }

    return { result: null, reason: lastReason };
  }

  public async generate(request: AiGenerateRequest): Promise<AiGenerateResult> {
    const reasons: string[] = [];

    const primary = await this.tryProvider('gemini', request);
    if (primary.result) {
      return primary.result;
    }
    if (primary.reason) {
      reasons.push(primary.reason);
    }

    const backup = await this.tryProvider('groq', request);
    if (backup.result) {
      this.usageTracker.recordFallback();
      return backup.result;
    }
    if (backup.reason) {
      reasons.push(backup.reason);
    }

    throw new AiUnavailableError(
      `All AI providers unavailable for task "${request.task}"`,
      reasons
    );
  }
}
