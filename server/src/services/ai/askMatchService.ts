import type { AskResponse, BatterScorecardEntry, BowlerScorecardEntry } from '@shared/types';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { BallEventModel } from '../../models/BallEvent.js';
import { MatchModel, type IMatch } from '../../models/Match.js';
import { AppError } from '../../utils/AppError.js';
import type { AiService } from './aiService.js';

const ASK_RATE_LIMIT_MAX = 10;
const ASK_RATE_LIMIT_WINDOW_MS = 60_000;
const askTimestamps = new Map<string, number[]>();

export function resetAskRateLimiters(): void {
  askTimestamps.clear();
}

function enforceAskRateLimit(userId: string): void {
  const now = Date.now();
  const recent = (askTimestamps.get(userId) ?? []).filter((ts) => now - ts < ASK_RATE_LIMIT_WINDOW_MS);
  if (recent.length >= ASK_RATE_LIMIT_MAX) {
    throw new AppError(
      'Rate limit exceeded for Ask the Match. Please wait a minute before asking again.',
      HTTP_STATUS.TOO_MANY_REQUESTS,
      'RATE_LIMITED'
    );
  }
  recent.push(now);
  askTimestamps.set(userId, recent);
}

interface VerifiedMatchStats {
  matchId: string;
  title: string;
  status: string;
  venue: string;
  format: string;
  oversLimit: number | null;
  cycle: number;
  resultText: string | null;
  totalBallsRecorded: number;
  currentInnings: number;
  innings: Array<{
    number: number;
    battingCode: string;
    bowlingCode: string;
    score: string;
    overs: string;
    runRate: number;
    requiredRunRate: number | null;
    target: number | null;
    topBatter: { name: string; runs: number; balls: number; strikeRate: number } | null;
    topBowler: { name: string; wickets: number; runsConceded: number; overs: string; economy: number } | null;
    battingCard: Array<{ name: string; runs: number; balls: number; fours: number; sixes: number; dismissal: string }>;
    bowlingCard: Array<{ name: string; overs: string; runsConceded: number; wickets: number; economy: number }>;
  }>;
  foursCount: number;
  sixesCount: number;
}

function findTopBatter(card: BatterScorecardEntry[] | undefined) {
  if (!card || card.length === 0) return null;
  const sorted = [...card].sort((a, b) => b.runs - a.runs || a.balls - b.balls);
  const top = sorted[0];
  if (!top) return null;
  return { name: top.name, runs: top.runs, balls: top.balls, strikeRate: top.strikeRate };
}

function findTopBowler(card: BowlerScorecardEntry[] | undefined) {
  if (!card || card.length === 0) return null;
  const sorted = [...card].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded);
  const top = sorted[0];
  if (!top) return null;
  return {
    name: top.name,
    wickets: top.wickets,
    runsConceded: top.runsConceded,
    overs: top.overs,
    economy: top.economy
  };
}

export async function buildVerifiedMatchStats(matchId: string): Promise<VerifiedMatchStats> {
  const matchDoc = await MatchModel.findById(matchId);
  if (!matchDoc) {
    throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
  }

  const plain = matchDoc.toObject<IMatch>();
  const [totalBallsRecorded, foursCount, sixesCount] = await Promise.all([
    BallEventModel.countDocuments({ matchId, cycle: plain.cycle }),
    BallEventModel.countDocuments({ matchId, cycle: plain.cycle, runsBat: 4 }),
    BallEventModel.countDocuments({ matchId, cycle: plain.cycle, runsBat: 6 })
  ]);

  return {
    matchId: plain._id,
    title: plain.title,
    status: plain.status,
    venue: plain.venue,
    format: plain.format,
    oversLimit: plain.oversLimit,
    cycle: plain.cycle,
    resultText: plain.resultText,
    totalBallsRecorded,
    currentInnings: plain.currentInnings,
    innings: plain.innings.map((inn) => ({
      number: inn.number,
      battingCode: inn.battingCode,
      bowlingCode: inn.bowlingCode,
      score: `${inn.runs}/${inn.wickets}`,
      overs: inn.overs,
      runRate: inn.runRate ?? 0,
      requiredRunRate: inn.requiredRunRate ?? null,
      target: inn.target ?? null,
      topBatter: findTopBatter(inn.battingCard),
      topBowler: findTopBowler(inn.bowlingCard),
      battingCard: (inn.battingCard ?? []).map((b) => ({
        name: b.name,
        runs: b.runs,
        balls: b.balls,
        fours: b.fours,
        sixes: b.sixes,
        dismissal: b.dismissal
      })),
      bowlingCard: (inn.bowlingCard ?? []).map((bw) => ({
        name: bw.name,
        overs: bw.overs,
        runsConceded: bw.runsConceded,
        wickets: bw.wickets,
        economy: bw.economy
      }))
    })),
    foursCount,
    sixesCount
  };
}

/**
 * Deterministic grounded fallback answer used only if both AI providers fail.
 * Strictly answers from stored MongoDB stats and refuses off-topic/unsupported questions.
 */
function buildDeterministicGroundedAnswer(question: string, stats: VerifiedMatchStats): string {
  const q = question.toLowerCase();
  const active =
    stats.innings.find((i) => i.number === stats.currentInnings) ?? stats.innings[0];

  if (/\b(weather|stadium capacity|ticket|coach|referee|umpire|salary|age|wife|born|history|world cup|ipl)\b/i.test(q)) {
    return "I don't have that information in the stored match data for this match.";
  }

  if (stats.innings.length === 0 || !active) {
    return `Match "${stats.title}" is currently ${stats.status} with no innings statistics recorded yet.`;
  }

  if (/\b(top scorer|highest scorer|most runs|leading batter|best batter)\b/i.test(q)) {
    const allBatters = stats.innings.flatMap((i) => i.battingCard);
    if (allBatters.length === 0) {
      return 'No batting statistics are recorded yet for this match.';
    }
    const top = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0]!;
    return `The top scorer so far is ${top.name} with ${top.runs} run${top.runs === 1 ? '' : 's'} off ${top.balls} ball${top.balls === 1 ? '' : 's'}.`;
  }

  if (/\b(most wickets|top bowler|leading bowler|best bowler|wickets)\b/i.test(q)) {
    if (/\bhow many wickets|total wickets\b/i.test(q)) {
      return `${active.battingCode} are on ${active.score} (${active.overs} overs) in innings ${active.number}.`;
    }
    const allBowlers = stats.innings.flatMap((i) => i.bowlingCard);
    if (allBowlers.length === 0) {
      return 'No bowling statistics are recorded yet for this match.';
    }
    const top = [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0]!;
    return `${top.name} leads the bowling with ${top.wickets} wicket${top.wickets === 1 ? '' : 's'} for ${top.runsConceded} run${top.runsConceded === 1 ? '' : 's'} in ${top.overs} overs.`;
  }

  if (/\b(run rate|crr|rrr|required rate)\b/i.test(q)) {
    const rrrText =
      active.requiredRunRate !== null ? ` Required run rate is ${active.requiredRunRate.toFixed(2)}.` : '';
    return `Current run rate for ${active.battingCode} is ${active.runRate.toFixed(2)} (${active.score} in ${active.overs} overs).${rrrText}`;
  }

  if (/\b(status|result|who won|score|overview|update)\b/i.test(q)) {
    const resultPart = stats.resultText ? ` Result: ${stats.resultText}.` : '';
    return `${stats.title} is ${stats.status}. Innings ${active.number}: ${active.battingCode} ${active.score} (${active.overs} ov, CRR ${active.runRate.toFixed(2)}).${resultPart}`;
  }

  return "I can only answer questions supported by the stored match statistics (score, top scorer, wickets, run rate, player performance, or match status).";
}

/**
 * M6-B: Ask the Match grounded strictly in verified MongoDB statistics.
 * Returns exact contract `{ "answer": "..." }`.
 */
export async function askTheMatch(
  matchId: string,
  userId: string,
  question: string,
  aiService: AiService
): Promise<AskResponse> {
  enforceAskRateLimit(userId);
  const stats = await buildVerifiedMatchStats(matchId);

  const tier = question.length > 80 || /\b(compare|analyze|analyse|summary|why|momentum)\b/i.test(question)
    ? 'advanced'
    : 'light';

  try {
    const result = await aiService.generate({
      task: 'ask',
      tier,
      maxOutputTokens: 200,
      temperature: 0.1,
      systemInstruction:
        'You are WicketPulse Match Assistant. Answer the user question using ONLY the verified JSON match statistics provided. NEVER invent players, scores, balls, dates, or external facts. If the answer cannot be verified strictly from the JSON data, reply clearly that the information is not available in the stored match data. Keep answers concise (1–3 sentences).',
      prompt: JSON.stringify({
        question,
        verifiedMatchData: stats
      })
    });

    const answer = result.text.trim();
    if (!answer) {
      throw new Error('AI returned an empty answer');
    }

    return { answer };
  } catch {
    aiService.recordFallbackUsed();
    return { answer: buildDeterministicGroundedAnswer(question, stats) };
  }
}
