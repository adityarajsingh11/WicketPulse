export interface BrandConfig {
  readonly name: string;
  readonly tagline: string;
  readonly phaseLabel: string;
}

export interface RoadmapPhase {
  readonly id: number;
  readonly title: string;
  readonly status: 'done' | 'active' | 'planned';
}

export const BRAND: BrandConfig = Object.freeze({
  name: 'WicketPulse',
  tagline: 'Every Ball. Every Moment. Every Pulse.',
  phaseLabel: 'Phase 3 Engine & Simulator'
});

export const API_ENDPOINTS = Object.freeze({
  HEALTH: '/health',
  HEALTH_READY: '/health/ready',
  AUTH_SIGNUP: '/auth/signup',
  AUTH_LOGIN: '/auth/login',
  AUTH_ME: '/auth/me',
  MATCHES: '/matches'
} as const);

export const AUTH_TOKEN_STORAGE_KEY = 'wicketpulse_auth_token';

export const ROADMAP_PHASES: readonly RoadmapPhase[] = Object.freeze([
  { id: 1, title: 'Architecture & Foundation', status: 'done' },
  { id: 2, title: 'Authentication & Matches', status: 'done' },
  { id: 3, title: 'Cricket Engine & Demo Simulator', status: 'active' },
  { id: 4, title: 'Real-time WebSocket Stream', status: 'planned' },
  { id: 5, title: 'Predictions & Fan Community', status: 'planned' },
  { id: 6, title: 'AI Commentary & Ask the Match', status: 'planned' },
  { id: 7, title: 'UI Polish, Testing & Deployment', status: 'planned' }
]);
