import type { Team } from '@shared/types';
import type { BatRuns, DeliveryInput, WicketKind } from './cricketEngine.js';

const WICKET_KINDS: readonly WicketKind[] = [
  'CAUGHT',
  'BOWLED',
  'LBW',
  'RUN_OUT',
  'STUMPED',
  'HIT_WICKET'
];

/**
 * Generates a realistic T5 delivery using an injectable PRNG (`() => [0, 1)`)
 * so unit tests can be 100% deterministic.
 */
export function generateRandomDelivery(
  bowlingTeam: Team,
  rng: () => number = Math.random
): DeliveryInput {
  const roll = rng();

  // ~6% extras
  if (roll < 0.03) {
    return { runsBat: 0, extraType: 'WIDE', extraRuns: 1 };
  }
  if (roll < 0.045) {
    const nbRuns: BatRuns = rng() < 0.4 ? 1 : rng() < 0.75 ? 4 : 0;
    return { runsBat: nbRuns, extraType: 'NO_BALL' };
  }
  if (roll < 0.055) {
    return { runsBat: 0, extraType: 'LEG_BYE', extraRuns: rng() < 0.7 ? 1 : 2 };
  }
  if (roll < 0.06) {
    return { runsBat: 0, extraType: 'BYE', extraRuns: 1 };
  }

  // ~7% wickets (keeps 5-over innings exciting without ending too fast)
  if (roll < 0.13) {
    const kind = WICKET_KINDS[Math.floor(rng() * WICKET_KINDS.length)] ?? 'BOWLED';
    const fielderPool = bowlingTeam.players;
    const fielder =
      kind === 'CAUGHT' || kind === 'RUN_OUT' || kind === 'STUMPED'
        ? fielderPool[Math.floor(rng() * fielderPool.length)]?.name ?? null
        : null;
    return {
      runsBat: 0,
      extraType: 'NONE',
      wicket: { kind, fielder }
    };
  }

  // Realistic T5 scoring distribution
  const runRoll = rng();
  let runsBat: BatRuns;
  if (runRoll < 0.24) runsBat = 0;
  else if (runRoll < 0.54) runsBat = 1;
  else if (runRoll < 0.68) runsBat = 2;
  else if (runRoll < 0.71) runsBat = 3;
  else if (runRoll < 0.87) runsBat = 4;
  else runsBat = 6;

  return { runsBat, extraType: 'NONE' };
}
