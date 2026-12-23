import type { ScoringRulesConfig } from '@shared/types';

/**
 * Centralized, configurable prediction scoring rules for WicketPulse Phase 5.
 * Never trust frontend-calculated scores or points.
 */
export const SCORING_RULES: Readonly<ScoringRulesConfig> = Object.freeze({
  matchWinnerPoints: 25,
  tossWinnerPoints: 10,
  scoreExactPoints: 30,
  scoreWithin5Points: 20,
  scoreWithin15Points: 10
});
