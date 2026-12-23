import { Types } from 'mongoose';
import type { InningsSummary, Match, MatchStatus } from '@shared/types';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MatchModel, toPublicMatch } from '../models/Match.js';
import { AppError } from '../utils/AppError.js';
import type { CreateMatchBody, UpdateMatchBody } from '../utils/validation.js';

function slugifyMatchId(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = new Types.ObjectId().toString().slice(-6);
  return `${base || 'match'}-${suffix}`;
}

export async function listMatches(status?: MatchStatus): Promise<Match[]> {
  const filter = status ? { status } : {};
  const docs = await MatchModel.find(filter).sort({ startTime: -1, updatedAt: -1 });
  return docs.map((doc) => toPublicMatch(doc));
}

export async function getMatchById(id: string): Promise<Match> {
  const doc = await MatchModel.findById(id);
  if (!doc) {
    throw new AppError(`Match "${id}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
  }
  return toPublicMatch(doc);
}

export async function createMatch(input: CreateMatchBody, createdByUserId?: string): Promise<Match> {
  const id = input.id ?? slugifyMatchId(input.title);

  const existing = await MatchModel.findById(id).lean();
  if (existing) {
    throw new AppError(
      `A match with id "${id}" already exists`,
      HTTP_STATUS.CONFLICT,
      'MATCH_ALREADY_EXISTS'
    );
  }

  const [teamA, teamB] = input.teams;
  const defaultInnings: InningsSummary[] = [
    {
      number: 1,
      battingCode: teamA.code,
      bowlingCode: teamB.code,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0'
    }
  ];

  const doc = await MatchModel.create({
    _id: id,
    title: input.title,
    format: input.format,
    oversLimit: input.oversLimit,
    status: input.status,
    venue: input.venue,
    startTime: input.startTime ? new Date(input.startTime) : null,
    predictionDeadline: input.predictionDeadline ? new Date(input.predictionDeadline) : null,
    isDemo: input.isDemo ?? id === 'demo',
    cycle: 1,
    teams: [teamA, teamB],
    toss: input.toss ?? null,
    currentInnings: input.currentInnings,
    innings: input.innings ?? defaultInnings,
    seq: 0,
    version: 0,
    resultText: input.resultText ?? null,
    createdBy:
      createdByUserId && Types.ObjectId.isValid(createdByUserId)
        ? new Types.ObjectId(createdByUserId)
        : null
  });

  return toPublicMatch(doc);
}

export async function updateMatch(id: string, input: UpdateMatchBody): Promise<Match> {
  const doc = await MatchModel.findById(id);
  if (!doc) {
    throw new AppError(`Match "${id}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
  }

  if (input.title !== undefined) doc.title = input.title;
  if (input.format !== undefined) doc.format = input.format;
  if (input.oversLimit !== undefined) doc.oversLimit = input.oversLimit;
  if (input.status !== undefined) doc.status = input.status;
  if (input.venue !== undefined) doc.venue = input.venue;
  if (input.startTime !== undefined) {
    doc.startTime = input.startTime ? new Date(input.startTime) : null;
  }
  if (input.predictionDeadline !== undefined) {
    doc.predictionDeadline = input.predictionDeadline ? new Date(input.predictionDeadline) : null;
  }
  if (input.isDemo !== undefined) {
    doc.isDemo = input.isDemo;
  }
  if (input.teams !== undefined) {
    doc.teams = [input.teams[0], input.teams[1]];
  }
  if (input.toss !== undefined) {
    if (input.toss !== null) {
      const teamCodes = new Set(doc.teams.map((t) => t.code.toUpperCase()));
      if (!teamCodes.has(input.toss.winnerCode.toUpperCase())) {
        throw new AppError(
          'Toss winner must match one of the two teams in this match',
          HTTP_STATUS.BAD_REQUEST,
          'VALIDATION_ERROR'
        );
      }
    }
    doc.toss = input.toss;
  }
  if (input.currentInnings !== undefined) doc.currentInnings = input.currentInnings;
  if (input.innings !== undefined) doc.innings = input.innings;
  if (input.resultText !== undefined) doc.resultText = input.resultText;

  doc.version += 1;
  await doc.save();

  return toPublicMatch(doc);
}

export async function deleteMatch(id: string): Promise<void> {
  const deleted = await MatchModel.findByIdAndDelete(id);
  if (!deleted) {
    throw new AppError(`Match "${id}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
  }
}
