export interface BrandConfig {
  readonly name: string;
  readonly tagline: string;
  readonly phaseLabel: string;
}

export interface RoadmapPhase {
  readonly id: number;
  readonly title: string;
  readonly status: 'active' | 'planned';
}

export const BRAND: BrandConfig = Object.freeze({
  name: 'WicketPulse',
  tagline: 'Every Ball. Every Moment. Every Pulse.',
  phaseLabel: 'Phase 1 Foundation'
});

export const API_ENDPOINTS = Object.freeze({
  HEALTH: '/health',
  HEALTH_READY: '/health/ready'
} as const);

export const ROADMAP_PHASES: readonly RoadmapPhase[] = Object.freeze([
  { id: 1, title: 'Architecture & Foundation', status: 'active' },
  { id: 2, title: 'Authentication & Matches', status: 'planned' },
  { id: 3, title: 'Cricket Engine & Demo Simulator', status: 'planned' },
  { id: 4, title: 'Real-time WebSocket Stream', status: 'planned' },
  { id: 5, title: 'Predictions & Fan Community', status: 'planned' },
  { id: 6, title: 'AI Commentary & Ask the Match', status: 'planned' },
  { id: 7, title: 'UI Polish, Testing & Deployment', status: 'planned' }
]);
