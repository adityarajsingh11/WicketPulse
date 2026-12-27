import type { Team } from '@shared/types';
import { MatchModel } from '../models/Match.js';
import { createInitialInnings } from './cricketEngine.js';

export const DEMO_MATCH_ID = 'demo';

export const DEMO_TEAMS: [Team, Team] = [
  {
    code: 'IND',
    name: 'India',
    color: '#3b82f6',
    players: [
      { id: 'ind-1', name: 'R. Sharma', role: 'BATTER' },
      { id: 'ind-2', name: 'Y. Jaiswal', role: 'BATTER' },
      { id: 'ind-3', name: 'V. Kohli', role: 'BATTER' },
      { id: 'ind-4', name: 'S. Yadav', role: 'BATTER' },
      { id: 'ind-5', name: 'R. Pant', role: 'WICKET_KEEPER' },
      { id: 'ind-6', name: 'H. Pandya', role: 'ALL_ROUNDER' },
      { id: 'ind-7', name: 'R. Jadeja', role: 'ALL_ROUNDER' },
      { id: 'ind-8', name: 'A. Patel', role: 'ALL_ROUNDER' },
      { id: 'ind-9', name: 'J. Bumrah', role: 'BOWLER' },
      { id: 'ind-10', name: 'A. Singh', role: 'BOWLER' },
      { id: 'ind-11', name: 'M. Siraj', role: 'BOWLER' }
    ]
  },
  {
    code: 'AUS',
    name: 'Australia',
    color: '#eab308',
    players: [
      { id: 'aus-1', name: 'T. Head', role: 'BATTER' },
      { id: 'aus-2', name: 'M. Marsh', role: 'ALL_ROUNDER' },
      { id: 'aus-3', name: 'S. Smith', role: 'BATTER' },
      { id: 'aus-4', name: 'G. Maxwell', role: 'ALL_ROUNDER' },
      { id: 'aus-5', name: 'J. Inglis', role: 'WICKET_KEEPER' },
      { id: 'aus-6', name: 'M. Stoinis', role: 'ALL_ROUNDER' },
      { id: 'aus-7', name: 'T. David', role: 'BATTER' },
      { id: 'aus-8', name: 'P. Cummins', role: 'BOWLER' },
      { id: 'aus-9', name: 'M. Starc', role: 'BOWLER' },
      { id: 'aus-10', name: 'A. Zampa', role: 'BOWLER' },
      { id: 'aus-11', name: 'J. Hazlewood', role: 'BOWLER' }
    ]
  }
];

/**
 * Idempotently bootstraps match ID "demo" (5 overs/innings).
 * Never overwrites an existing "demo" match so backend restarts resume safely from the last saved `seq`.
 */
export async function ensureDemoMatch(intervalMs = 3000): Promise<void> {
  const existing = await MatchModel.findById(DEMO_MATCH_ID).lean();
  if (existing) {
    return;
  }

  const openingInnings = createInitialInnings(1, DEMO_TEAMS[0], DEMO_TEAMS[1]);

  try {
    await MatchModel.create({
      _id: DEMO_MATCH_ID,
      title: 'WicketPulse Live Demo — IND vs AUS',
      format: 'T5',
      oversLimit: 5,
      status: 'LIVE',
      venue: 'WicketPulse Arena',
      startTime: new Date(),
      cycle: 1,
      teams: DEMO_TEAMS,
      toss: { winnerCode: 'IND', decision: 'BAT' },
      currentInnings: 1,
      innings: [openingInnings],
      seq: 0,
      version: 0,
      resultText: null,
      isDemo: true,
      sourceType: 'SIMULATOR',
      provider: null,
      simulator: {
        active: false,
        intervalMs,
        ownerInstanceId: null,
        leaseUntil: null,
        lastTickAt: null
      }
    });
  } catch (err) {
    // Another instance may have created "demo" concurrently
    const code = (err as { code?: number }).code;
    if (code !== 11000) {
      throw err;
    }
  }
}
