import type { BallEvent } from '@shared/types';

/**
 * Deterministic fallback one-line commentary used ONLY when both Gemini and Groq fail
 * or are unconfigured after retries. Always flagged `isAiGenerated: false`, `commentarySource: 'fallback'`.
 */
export function buildFallbackCommentary(ball: BallEvent): string {
  const prefix = `${ball.bowler} to ${ball.batter}:`;

  if (ball.wicket) {
    const kindLabel = ball.wicket.kind.replace('_', ' ').toLowerCase();
    const fielder = ball.wicket.fielder ? ` (fielder: ${ball.wicket.fielder})` : '';
    return `${prefix} Wicket! ${ball.wicket.dismissedPlayer} is out ${kindLabel}${fielder}.`;
  }

  if (ball.extraType === 'WIDE') {
    return `${prefix} Wide delivery, ${ball.runsExtra} extra run${ball.runsExtra === 1 ? '' : 's'} added.`;
  }

  if (ball.extraType === 'NO_BALL') {
    return ball.runsBat > 0
      ? `${prefix} No-ball! ${ball.runsBat} run${ball.runsBat === 1 ? '' : 's'} off the bat plus 1 extra.`
      : `${prefix} No-ball called, 1 extra run to the total.`;
  }

  if (ball.extraType === 'BYE') {
    return `${prefix} ${ball.runsExtra} bye${ball.runsExtra === 1 ? '' : 's'} taken past the keeper.`;
  }

  if (ball.extraType === 'LEG_BYE') {
    return `${prefix} ${ball.runsExtra} leg bye${ball.runsExtra === 1 ? '' : 's'} off the pads.`;
  }

  if (ball.runsBat === 6) {
    return `${prefix} Massive six! Cleared the boundary for 6 runs.`;
  }

  if (ball.runsBat === 4) {
    return `${prefix} Four! Driven cleanly to the boundary rope.`;
  }

  if (ball.runsBat === 0) {
    return `${prefix} Dot ball, no run scored.`;
  }

  return `${prefix} ${ball.runsBat} run${ball.runsBat === 1 ? '' : 's'} taken, moving to ${ball.score.runs}/${ball.score.wickets}.`;
}

/**
 * Sanitizes AI commentary down to a single concise line.
 */
export function normalizeOneLineCommentary(raw: string): string {
  const oneLine = raw
    .replace(/\r?\n+/g, ' ')
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return oneLine.slice(0, 220);
}
