import { z } from 'zod';
import type { CommentarySource, InningsAiSummary } from '@shared/types';
import { BallEventModel } from '../../models/BallEvent.js';
import {
  InningsSummaryModel,
  toPublicInningsSummary
} from '../../models/InningsSummaryDoc.js';
import { MatchModel, type IMatch } from '../../models/Match.js';
import { matchEventBus } from '../matchEventBus.js';
import type { AiService } from './aiService.js';

const aiSummarySchema = z.object({
  summary: z.string().trim().min(10).max(500),
  highlights: z.tuple([
    z.string().trim().min(5).max(200),
    z.string().trim().min(5).max(200),
    z.string().trim().min(5).max(200)
  ])
});

function buildDeterministicSummary(
  battingCode: string,
  bowlingCode: string,
  runs: number,
  wickets: number,
  overs: string,
  fours: number,
  sixes: number,
  ballCount: number,
  topBatterLine: string,
  topBowlerLine: string
): { summary: string; highlights: [string, string, string] } {
  return {
    summary: `${battingCode} posted ${runs}/${wickets} in ${overs} overs against ${bowlingCode} across ${ballCount} recorded deliveries.`,
    highlights: [
      topBatterLine,
      topBowlerLine,
      `Boundary count: ${fours} four${fours === 1 ? '' : 's'} and ${sixes} six${sixes === 1 ? '' : 'es'} scored in the innings.`
    ]
  };
}

/**
 * G2: Generates and persists an AI Innings Summary with EXACTLY 3 highlights.
 * Idempotent per `(matchId, cycle, innings)` via unique compound MongoDB index.
 * Never throws unhandled errors into the live scoring loop.
 */
export async function generateInningsSummary(
  matchId: string,
  cycle: number,
  inningsNumber: 1 | 2,
  aiService: AiService
): Promise<InningsAiSummary | null> {
  // Fast duplicate check
  const existing = await InningsSummaryModel.findOne({
    matchId,
    cycle,
    innings: inningsNumber
  }).lean();
  if (existing) {
    return toPublicInningsSummary(existing);
  }

  const [matchDoc, balls] = await Promise.all([
    MatchModel.findById(matchId),
    BallEventModel.find({ matchId, cycle, innings: inningsNumber }).sort({ seq: 1 }).lean()
  ]);

  if (!matchDoc || balls.length === 0) {
    // Insufficient data — safely skip rather than fabricating a summary
    return null;
  }

  const plain = matchDoc.toObject<IMatch>();
  const inn = plain.innings.find((i) => i.number === inningsNumber);
  if (!inn) return null;

  const fours = balls.filter((b) => b.runsBat === 4).length;
  const sixes = balls.filter((b) => b.runsBat === 6).length;
  const wicketsList = balls.filter((b) => b.wicket !== null);

  const topBatter = [...(inn.battingCard ?? [])].sort((a, b) => b.runs - a.runs)[0];
  const topBowler = [...(inn.bowlingCard ?? [])].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  )[0];

  const topBatterLine = topBatter
    ? `Top scorer: ${topBatter.name} made ${topBatter.runs} (${topBatter.balls} balls, SR ${topBatter.strikeRate.toFixed(1)}).`
    : `${inn.battingCode} reached ${inn.runs}/${inn.wickets} in ${inn.overs} overs.`;

  const topBowlerLine = topBowler
    ? `Best bowler: ${topBowler.name} returned ${topBowler.wickets}/${topBowler.runsConceded} (${topBowler.overs} overs).`
    : `${inn.bowlingCode} captured ${wicketsList.length} wicket${wicketsList.length === 1 ? '' : 's'}.`;

  let summaryText: string;
  let highlights: [string, string, string];
  let source: CommentarySource;
  let isAiGenerated: boolean;
  let model: string | null = null;

  try {
    const aiResult = await aiService.generate({
      task: 'innings_summary',
      tier: 'advanced',
      jsonMode: true,
      maxOutputTokens: 280,
      temperature: 0.3,
      systemInstruction:
        'You are a cricket analyst summarizing a completed innings using ONLY the provided stored match statistics. Return strict JSON: {"summary": string, "highlights": [string, string, string]}. Provide EXACTLY 3 concise, meaningful highlights. Do not invent any facts.',
      prompt: JSON.stringify({
        battingCode: inn.battingCode,
        bowlingCode: inn.bowlingCode,
        score: `${inn.runs}/${inn.wickets}`,
        overs: inn.overs,
        runRate: inn.runRate ?? 0,
        fours,
        sixes,
        wickets: wicketsList.length,
        totalBalls: balls.length,
        topBatter: topBatter
          ? { name: topBatter.name, runs: topBatter.runs, balls: topBatter.balls }
          : null,
        topBowler: topBowler
          ? {
              name: topBowler.name,
              wickets: topBowler.wickets,
              runsConceded: topBowler.runsConceded,
              overs: topBowler.overs
            }
          : null
      })
    });

    const parsed = aiSummarySchema.safeParse(JSON.parse(aiResult.text));
    if (!parsed.success) {
      throw new Error('AI innings summary JSON did not match required 3-highlight schema');
    }

    summaryText = parsed.data.summary;
    highlights = parsed.data.highlights;
    source = aiResult.provider;
    isAiGenerated = true;
    model = aiResult.model;
  } catch {
    aiService.recordFallbackUsed();
    const fallback = buildDeterministicSummary(
      inn.battingCode,
      inn.bowlingCode,
      inn.runs,
      inn.wickets,
      inn.overs,
      fours,
      sixes,
      balls.length,
      topBatterLine,
      topBowlerLine
    );
    summaryText = fallback.summary;
    highlights = fallback.highlights;
    source = 'fallback';
    isAiGenerated = false;
  }

  try {
    const created = await InningsSummaryModel.create({
      matchId,
      cycle,
      innings: inningsNumber,
      battingCode: inn.battingCode,
      bowlingCode: inn.bowlingCode,
      runs: inn.runs,
      wickets: inn.wickets,
      overs: inn.overs,
      summary: summaryText,
      highlights,
      source,
      isAiGenerated,
      model,
      generatedAt: new Date()
    });

    const publicSummary = toPublicInningsSummary(created);
    await matchEventBus.publishInningsSummary(matchId, publicSummary);
    return publicSummary;
  } catch (err) {
    const code = (err as { code?: number }).code;
    if (code === 11000) {
      const winner = await InningsSummaryModel.findOne({
        matchId,
        cycle,
        innings: inningsNumber
      }).lean();
      return winner ? toPublicInningsSummary(winner) : null;
    }
    throw err;
  }
}

export async function getMatchInningsSummaries(matchId: string): Promise<InningsAiSummary[]> {
  const docs = await InningsSummaryModel.find({ matchId })
    .sort({ cycle: -1, innings: 1 })
    .limit(10)
    .lean();
  return docs.map((doc) => toPublicInningsSummary(doc));
}
