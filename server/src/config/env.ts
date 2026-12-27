import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const PLACEHOLDER_MONGO_VALUES = new Set<string>([
  '',
  'your_mongodb_connection_string',
  'mongodb+srv://...'
]);

const PLACEHOLDER_JWT_VALUES = new Set<string>([
  '',
  'replace_with_secure_random_secret'
]);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  CLIENT_URL: z.string().trim().min(1).default('http://localhost:5173'),
  MONGODB_URI: z.string().trim().optional().default(''),
  JWT_SECRET: z.string().trim().optional().default(''),
  JWT_EXPIRES_IN: z.string().trim().min(1).default('7d'),
  GEMINI_API_KEY: z.string().trim().optional().default(''),
  GEMINI_MODEL_LIGHT: z.string().trim().min(1).default('gemini-3.5-flash-lite'),
  GEMINI_MODEL_ADVANCED: z.string().trim().min(1).default('gemini-3.6-flash'),
  GROQ_API_KEY: z.string().trim().optional().default(''),
  GROQ_MODEL_LIGHT: z.string().trim().min(1).default('openai/gpt-oss-20b'),
  GROQ_MODEL_ADVANCED: z.string().trim().min(1).default('openai/gpt-oss-120b'),
  AI_TIMEOUT_MS: z.coerce.number().int().min(500).max(30000).default(8000),
  AI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  AI_COMMENTARY_CONCURRENCY: z.coerce.number().int().min(1).max(10).default(2),
  REDIS_URL: z.string().trim().optional().default(''),
  VAPID_PUBLIC_KEY: z.string().trim().optional().default(''),
  VAPID_PRIVATE_KEY: z.string().trim().optional().default(''),
  VAPID_SUBJECT: z.string().trim().min(1).default('mailto:alerts@wicketpulse.local'),
  SPORTSCORE_API_KEY: z.string().trim().optional().default(''),
  SPORTSCORE_BASE_URL: z.string().trim().url().default('https://sportscore.com'),
  CRICKETDATA_API_KEY: z.string().trim().optional().default(''),
  CRICKETDATA_BASE_URL: z.string().trim().url().default('https://api.cricapi.com/v1'),
  CRICKET_SYNC_ENABLED: z
    .enum(['true', 'false'])
    .optional()
    .default('true'),
  JSON_BODY_LIMIT: z.string().trim().min(1).default('1mb'),
  SIM_INTERVAL_MS: z.coerce.number().int().min(500).max(3000).default(3000),
  DEMO_SIM_AUTOSTART: z
    .enum(['true', 'false'])
    .optional()
    .default('true'),
  MATCH_RETENTION_ENABLED: z
    .enum(['true', 'false'])
    .optional()
    .default('false'),
  MATCH_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  MATCH_RETENTION_DRY_RUN: z
    .enum(['true', 'false'])
    .optional()
    .default('true')
});

export type NodeEnv = 'development' | 'test' | 'production';

export interface IntegrationConfig {
  readonly jwtConfigured: boolean;
  readonly geminiConfigured: boolean;
  readonly groqConfigured: boolean;
  readonly redisConfigured: boolean;
  readonly sportScoreConfigured: boolean;
  readonly cricketDataConfigured: boolean;
}

export interface CricketDataConfig {
  readonly sportScoreApiKey: string;
  readonly sportScoreBaseUrl: string;
  readonly cricketDataApiKey: string;
  readonly cricketDataBaseUrl: string;
  readonly syncEnabled: boolean;
}

export interface AiConfig {
  readonly geminiApiKey: string;
  readonly geminiModelLight: string;
  readonly geminiModelAdvanced: string;
  readonly groqApiKey: string;
  readonly groqModelLight: string;
  readonly groqModelAdvanced: string;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly commentaryConcurrency: number;
}

export interface PushConfig {
  readonly publicKey: string;
  readonly privateKey: string;
  readonly subject: string;
  readonly configured: boolean;
}

export interface RetentionConfig {
  readonly enabled: boolean;
  readonly days: number;
  readonly dryRun: boolean;
}

export interface AppEnv {
  readonly nodeEnv: NodeEnv;
  readonly isProduction: boolean;
  readonly isTest: boolean;
  readonly port: number;
  readonly clientUrl: string;
  readonly allowedOrigins: readonly string[];
  readonly mongodbUri: string;
  readonly isMongoConfigured: boolean;
  readonly jwtSecret: string;
  readonly jwtExpiresIn: string;
  readonly isJwtConfigured: boolean;
  readonly jsonBodyLimit: string;
  readonly redisUrl: string;
  readonly isRedisConfigured: boolean;
  readonly simIntervalMs: number;
  readonly demoSimAutostart: boolean;
  readonly ai: AiConfig;
  readonly push: PushConfig;
  readonly cricketData: CricketDataConfig;
  readonly retention: RetentionConfig;
  readonly integrations: IntegrationConfig;
}

export function loadEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  const data = parsed.data;
  const allowedOrigins = data.CLIENT_URL.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  for (const origin of allowedOrigins) {
    try {
      // Throws if origin is not a valid URL
      new URL(origin);
    } catch {
      throw new Error(`Invalid CLIENT_URL origin: "${origin}"`);
    }
  }

  const hasValidMongoPrefix =
    data.MONGODB_URI.startsWith('mongodb://') ||
    data.MONGODB_URI.startsWith('mongodb+srv://');

  const isMongoConfigured =
    !PLACEHOLDER_MONGO_VALUES.has(data.MONGODB_URI) && hasValidMongoPrefix;

  if (
    data.MONGODB_URI &&
    !PLACEHOLDER_MONGO_VALUES.has(data.MONGODB_URI) &&
    !hasValidMongoPrefix
  ) {
    throw new Error('MONGODB_URI must start with "mongodb://" or "mongodb+srv://"');
  }

  const isJwtConfigured = !PLACEHOLDER_JWT_VALUES.has(data.JWT_SECRET);

  return Object.freeze({
    nodeEnv: data.NODE_ENV,
    isProduction: data.NODE_ENV === 'production',
    isTest: data.NODE_ENV === 'test',
    port: data.PORT,
    clientUrl: data.CLIENT_URL,
    allowedOrigins: Object.freeze(allowedOrigins),
    mongodbUri: isMongoConfigured ? data.MONGODB_URI : '',
    isMongoConfigured,
    jwtSecret: isJwtConfigured ? data.JWT_SECRET : '',
    jwtExpiresIn: data.JWT_EXPIRES_IN,
    isJwtConfigured,
    jsonBodyLimit: data.JSON_BODY_LIMIT,
    redisUrl: data.REDIS_URL,
    isRedisConfigured: Boolean(data.REDIS_URL),
    simIntervalMs: data.SIM_INTERVAL_MS,
    demoSimAutostart: data.DEMO_SIM_AUTOSTART === 'true' && data.NODE_ENV !== 'test',
    ai: Object.freeze({
      geminiApiKey: data.GEMINI_API_KEY,
      geminiModelLight: data.GEMINI_MODEL_LIGHT,
      geminiModelAdvanced: data.GEMINI_MODEL_ADVANCED,
      groqApiKey: data.GROQ_API_KEY,
      groqModelLight: data.GROQ_MODEL_LIGHT,
      groqModelAdvanced: data.GROQ_MODEL_ADVANCED,
      timeoutMs: data.AI_TIMEOUT_MS,
      maxRetries: data.AI_MAX_RETRIES,
      commentaryConcurrency: data.AI_COMMENTARY_CONCURRENCY
    }),
    push: Object.freeze({
      publicKey: data.VAPID_PUBLIC_KEY,
      privateKey: data.VAPID_PRIVATE_KEY,
      subject: data.VAPID_SUBJECT,
      configured: Boolean(data.VAPID_PUBLIC_KEY && data.VAPID_PRIVATE_KEY)
    }),
    cricketData: Object.freeze({
      sportScoreApiKey: data.SPORTSCORE_API_KEY,
      sportScoreBaseUrl: data.SPORTSCORE_BASE_URL.replace(/\/+$/, ''),
      cricketDataApiKey: data.CRICKETDATA_API_KEY,
      cricketDataBaseUrl: data.CRICKETDATA_BASE_URL.replace(/\/+$/, ''),
      syncEnabled: data.CRICKET_SYNC_ENABLED === 'true' && data.NODE_ENV !== 'test'
    }),
    retention: Object.freeze({
      enabled: data.MATCH_RETENTION_ENABLED === 'true' && data.NODE_ENV !== 'test',
      days: data.MATCH_RETENTION_DAYS,
      dryRun: data.MATCH_RETENTION_DRY_RUN === 'true'
    }),
    integrations: Object.freeze({
      jwtConfigured: isJwtConfigured,
      geminiConfigured: Boolean(data.GEMINI_API_KEY),
      groqConfigured: Boolean(data.GROQ_API_KEY),
      redisConfigured: Boolean(data.REDIS_URL),
      sportScoreConfigured: true, // SportScore supports anonymous free tier
      cricketDataConfigured: Boolean(data.CRICKETDATA_API_KEY)
    })
  });
}

export const env: AppEnv = loadEnv();
