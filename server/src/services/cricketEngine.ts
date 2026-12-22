import type {
  BallEvent,
  BatterScorecardEntry,
  BowlerScorecardEntry,
  ExtrasBreakdown,
  ExtraType,
  FallOfWicket,
  InningsSummary,
  MatchStatus,
  Team,
  TeamPlayer,
  WicketInfo
} from '@shared/types';

export type BatRuns = 0 | 1 | 2 | 3 | 4 | 6;
export type WicketKind = WicketInfo['kind'];

export interface DeliveryWicketInput {
  kind: WicketKind;
  fielder?: string | null;
}

export interface DeliveryInput {
  runsBat: BatRuns;
  extraType: ExtraType;
  /** Additional extra runs for WIDE / BYE / LEG_BYE (defaults to 1 when omitted) */
  extraRuns?: number;
  wicket?: DeliveryWicketInput | null;
}

export interface EngineMatchState {
  id: string;
  oversLimit: number;
  status: MatchStatus;
  cycle: number;
  teams: [Team, Team];
  currentInnings: 1 | 2;
  innings: InningsSummary[];
  seq: number;
  resultText: string | null;
}

export interface ApplyDeliveryResult {
  nextState: EngineMatchState;
  ballEvent: BallEvent;
  overCompleted: boolean;
  inningsCompleted: boolean;
  matchCompleted: boolean;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatOvers(legalBalls: number): string {
  const safeBalls = Math.max(0, Math.floor(legalBalls));
  const completedOvers = Math.floor(safeBalls / 6);
  const ballsInCurrent = safeBalls % 6;
  return `${completedOvers}.${ballsInCurrent}`;
}

export function getOneBasedOver(legalBallsBeforeDelivery: number): number {
  return Math.floor(Math.max(0, legalBallsBeforeDelivery) / 6) + 1;
}

export function calculateRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return round2((runs * 6) / legalBalls);
}

export function calculateRequiredRunRate(
  target: number | undefined,
  currentRuns: number,
  legalBalls: number,
  oversLimit: number
): number | null {
  if (target === undefined) return null;
  const runsNeeded = target - currentRuns;
  if (runsNeeded <= 0) return 0;
  const ballsRemaining = oversLimit * 6 - legalBalls;
  if (ballsRemaining <= 0) return null;
  return round2((runsNeeded * 6) / ballsRemaining);
}

export function calculateStrikeRate(runs: number, balls: number): number {
  if (balls <= 0) return 0;
  return round2((runs * 100) / balls);
}

export function calculateEconomy(runsConceded: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return round2((runsConceded * 6) / legalBalls);
}

function emptyExtras(): ExtrasBreakdown {
  return { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 };
}

function ensureTeamHasPlayers(team: Team): TeamPlayer[] {
  if (team.players.length >= 2) {
    return team.players;
  }
  const fallback: TeamPlayer[] = [...team.players];
  while (fallback.length < 2) {
    const idx = fallback.length + 1;
    fallback.push({
      id: `${team.code.toLowerCase()}-p${idx}`,
      name: `${team.code} Player ${idx}`,
      role: 'ALL_ROUNDER'
    });
  }
  return fallback;
}

function getBowlerPool(bowlingTeam: Team): TeamPlayer[] {
  const players = ensureTeamHasPlayers(bowlingTeam);
  const bowlers = players.filter((p) => p.role === 'BOWLER' || p.role === 'ALL_ROUNDER');
  return bowlers.length >= 2 ? bowlers : [...players].reverse();
}

function findOrCreateBatter(
  battingCard: BatterScorecardEntry[],
  player: TeamPlayer
): BatterScorecardEntry {
  const existing = battingCard.find((entry) => entry.playerId === player.id);
  if (existing) {
    return existing;
  }
  const created: BatterScorecardEntry = {
    playerId: player.id,
    name: player.name,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    strikeRate: 0,
    dismissal: 'not out',
    isOut: false,
    isOnStrike: false
  };
  battingCard.push(created);
  return created;
}

function findOrCreateBowler(
  bowlingCard: BowlerScorecardEntry[],
  player: TeamPlayer
): BowlerScorecardEntry {
  const existing = bowlingCard.find((entry) => entry.playerId === player.id);
  if (existing) {
    return existing;
  }
  const created: BowlerScorecardEntry = {
    playerId: player.id,
    name: player.name,
    legalBalls: 0,
    overs: '0.0',
    runsConceded: 0,
    wickets: 0,
    economy: 0,
    wides: 0,
    noBalls: 0
  };
  bowlingCard.push(created);
  return created;
}

export function createInitialInnings(
  number: 1 | 2,
  battingTeam: Team,
  bowlingTeam: Team,
  target?: number
): InningsSummary {
  const batters = ensureTeamHasPlayers(battingTeam);
  const bowlers = getBowlerPool(bowlingTeam);
  const striker = batters[0]!;
  const nonStriker = batters[1]!;
  const openingBowler = bowlers[0]!;

  const battingCard: BatterScorecardEntry[] = [
    {
      playerId: striker.id,
      name: striker.name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      strikeRate: 0,
      dismissal: 'not out',
      isOut: false,
      isOnStrike: true
    },
    {
      playerId: nonStriker.id,
      name: nonStriker.name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      strikeRate: 0,
      dismissal: 'not out',
      isOut: false,
      isOnStrike: false
    }
  ];

  const bowlingCard: BowlerScorecardEntry[] = [
    {
      playerId: openingBowler.id,
      name: openingBowler.name,
      legalBalls: 0,
      overs: '0.0',
      runsConceded: 0,
      wickets: 0,
      economy: 0,
      wides: 0,
      noBalls: 0
    }
  ];

  return {
    number,
    battingCode: battingTeam.code,
    bowlingCode: bowlingTeam.code,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    ...(target !== undefined ? { target } : {}),
    runRate: 0,
    requiredRunRate: target !== undefined ? calculateRequiredRunRate(target, 0, 0, 5) : null,
    extras: emptyExtras(),
    strikerId: striker.id,
    nonStrikerId: nonStriker.id,
    bowlerId: openingBowler.id,
    nextBatterIndex: 2,
    battingCard,
    bowlingCard,
    fallOfWickets: []
  };
}

function getTeamByCode(teams: [Team, Team], code: string): Team {
  const normalized = code.toUpperCase();
  if (teams[0].code.toUpperCase() === normalized) return teams[0];
  if (teams[1].code.toUpperCase() === normalized) return teams[1];
  return teams[0];
}

function formatDismissalText(
  kind: WicketKind,
  bowlerName: string,
  fielder?: string | null
): string {
  switch (kind) {
    case 'BOWLED':
      return `b ${bowlerName}`;
    case 'CAUGHT':
      return fielder ? `c ${fielder} b ${bowlerName}` : `c & b ${bowlerName}`;
    case 'LBW':
      return `lbw b ${bowlerName}`;
    case 'STUMPED':
      return fielder ? `st ${fielder} b ${bowlerName}` : `st b ${bowlerName}`;
    case 'RUN_OUT':
      return fielder ? `run out (${fielder})` : 'run out';
    case 'HIT_WICKET':
      return `hit wicket b ${bowlerName}`;
  }
}

function hydrateInnings(
  existing: InningsSummary | undefined,
  number: 1 | 2,
  teams: [Team, Team],
  oversLimit: number,
  target?: number
): InningsSummary {
  const battingTeam = existing ? getTeamByCode(teams, existing.battingCode) : teams[number === 1 ? 0 : 1];
  const bowlingTeam = existing ? getTeamByCode(teams, existing.bowlingCode) : teams[number === 1 ? 1 : 0];

  if (!existing || !existing.battingCard || !existing.bowlingCard || !existing.strikerId || !existing.bowlerId) {
    const initialized = createInitialInnings(number, battingTeam, bowlingTeam, target ?? existing?.target);
    if (initialized.target !== undefined) {
      initialized.requiredRunRate = calculateRequiredRunRate(initialized.target, 0, 0, oversLimit);
    }
    return initialized;
  }

  return {
    ...existing,
    extras: existing.extras ? { ...existing.extras } : emptyExtras(),
    battingCard: existing.battingCard.map((b) => ({ ...b })),
    bowlingCard: existing.bowlingCard.map((b) => ({ ...b })),
    fallOfWickets: existing.fallOfWickets ? existing.fallOfWickets.map((f) => ({ ...f })) : []
  };
}

function selectNextBowler(
  bowlingTeam: Team,
  currentBowlerId: string,
  completedOverNumber: number
): TeamPlayer {
  const pool = getBowlerPool(bowlingTeam);
  if (pool.length === 1) {
    return pool[0]!;
  }
  const candidate = pool[completedOverNumber % pool.length]!;
  if (candidate.id !== currentBowlerId) {
    return candidate;
  }
  return pool[(completedOverNumber + 1) % pool.length]!;
}

/**
 * Transitions a COMPLETED match into the next match cycle while strictly preserving `seq`.
 */
export function startNextCycle(state: EngineMatchState): EngineMatchState {
  const nextCycle = state.cycle + 1;
  // Alternate opening batting team every cycle for variety
  const battingFirst = nextCycle % 2 === 1 ? state.teams[0] : state.teams[1];
  const bowlingFirst = battingFirst.code === state.teams[0].code ? state.teams[1] : state.teams[0];
  const firstInnings = createInitialInnings(1, battingFirst, bowlingFirst);

  return {
    ...state,
    status: 'LIVE',
    cycle: nextCycle,
    currentInnings: 1,
    innings: [firstInnings],
    resultText: null
    // `seq` is intentionally NOT reset!
  };
}

/**
 * Transitions INNINGS_BREAK into live Innings 2 with target = innings1.runs + 1.
 */
export function beginSecondInnings(state: EngineMatchState): EngineMatchState {
  const inn1 = state.innings.find((i) => i.number === 1);
  if (!inn1) {
    throw new Error('Cannot start second innings without innings 1');
  }
  const target = inn1.runs + 1;
  const battingTeam = getTeamByCode(state.teams, inn1.bowlingCode);
  const bowlingTeam = getTeamByCode(state.teams, inn1.battingCode);
  const inn2 = createInitialInnings(2, battingTeam, bowlingTeam, target);
  inn2.requiredRunRate = calculateRequiredRunRate(target, 0, 0, state.oversLimit);

  return {
    ...state,
    status: 'LIVE',
    currentInnings: 2,
    innings: [inn1, inn2]
  };
}

/**
 * Pure cricket scoring state transition for a single delivery.
 */
export function applyDelivery(
  rawState: EngineMatchState,
  delivery: DeliveryInput,
  timestamp: Date = new Date()
): ApplyDeliveryResult {
  let state: EngineMatchState = {
    ...rawState,
    innings: rawState.innings.map((inn) => ({
      ...inn,
      extras: inn.extras ? { ...inn.extras } : undefined,
      battingCard: inn.battingCard?.map((b) => ({ ...b })),
      bowlingCard: inn.bowlingCard?.map((b) => ({ ...b })),
      fallOfWickets: inn.fallOfWickets?.map((f) => ({ ...f }))
    }))
  };

  if (state.status === 'INNINGS_BREAK') {
    state = beginSecondInnings(state);
  } else if (state.status === 'COMPLETED') {
    throw new Error('Cannot apply delivery to a COMPLETED match without starting next cycle');
  } else if (state.status === 'UPCOMING') {
    state.status = 'LIVE';
  }

  const inningsNumber = state.currentInnings;
  const inn1 = state.innings.find((i) => i.number === 1);
  const existingIdx = state.innings.findIndex((i) => i.number === inningsNumber);
  const target = inningsNumber === 2 ? (state.innings[existingIdx]?.target ?? (inn1 ? inn1.runs + 1 : undefined)) : undefined;

  const innings = hydrateInnings(
    existingIdx >= 0 ? state.innings[existingIdx] : undefined,
    inningsNumber,
    state.teams,
    state.oversLimit,
    target
  );

  const battingTeam = getTeamByCode(state.teams, innings.battingCode);
  const bowlingTeam = getTeamByCode(state.teams, innings.bowlingCode);
  const battersPool = ensureTeamHasPlayers(battingTeam);
  const bowlersPool = getBowlerPool(bowlingTeam);

  const strikerPlayer =
    battersPool.find((p) => p.id === innings.strikerId) ?? battersPool[0]!;
  const nonStrikerPlayer =
    battersPool.find((p) => p.id === innings.nonStrikerId) ?? battersPool[1]!;
  const bowlerPlayer =
    bowlersPool.find((p) => p.id === innings.bowlerId) ?? bowlersPool[0]!;

  const battingCard = innings.battingCard!;
  const bowlingCard = innings.bowlingCard!;
  const extras = innings.extras!;
  const fallOfWickets = innings.fallOfWickets!;

  const strikerCard = findOrCreateBatter(battingCard, strikerPlayer);
  const bowlerCard = findOrCreateBowler(bowlingCard, bowlerPlayer);

  // Normalize legal vs illegal delivery rules
  const extraType: ExtraType = delivery.extraType;
  let isLegalDelivery = true;
  let runsBat = 0;
  let runsExtra = 0;
  let bowlerRunsCharge = 0;
  let batterFacesBall = true;
  let shouldRotateForRuns = false;

  if (extraType === 'WIDE') {
    isLegalDelivery = false;
    runsBat = 0;
    runsExtra = Math.max(1, delivery.extraRuns ?? 1);
    bowlerRunsCharge = runsExtra;
    batterFacesBall = false;
    extras.wides += runsExtra;
    shouldRotateForRuns = (runsExtra - 1) % 2 === 1;
  } else if (extraType === 'NO_BALL') {
    isLegalDelivery = false;
    runsBat = delivery.runsBat;
    runsExtra = 1;
    bowlerRunsCharge = runsBat + 1;
    batterFacesBall = true;
    extras.noBalls += 1;
    shouldRotateForRuns = runsBat % 2 === 1;
  } else if (extraType === 'BYE') {
    isLegalDelivery = true;
    runsBat = 0;
    runsExtra = Math.max(1, delivery.extraRuns ?? 1);
    bowlerRunsCharge = 0;
    batterFacesBall = true;
    extras.byes += runsExtra;
    shouldRotateForRuns = runsExtra % 2 === 1;
  } else if (extraType === 'LEG_BYE') {
    isLegalDelivery = true;
    runsBat = 0;
    runsExtra = Math.max(1, delivery.extraRuns ?? 1);
    bowlerRunsCharge = 0;
    batterFacesBall = true;
    extras.legByes += runsExtra;
    shouldRotateForRuns = runsExtra % 2 === 1;
  } else {
    isLegalDelivery = true;
    runsBat = delivery.runsBat;
    runsExtra = 0;
    bowlerRunsCharge = runsBat;
    batterFacesBall = true;
    shouldRotateForRuns = runsBat % 2 === 1;
  }

  const runsTotal = runsBat + runsExtra;
  extras.total = extras.wides + extras.noBalls + extras.byes + extras.legByes;

  const legalBallsBefore = innings.legalBalls;
  const over = getOneBasedOver(legalBallsBefore);
  const ballInOver = (legalBallsBefore % 6) + 1;

  // Apply runs and balls
  innings.runs += runsTotal;
  if (isLegalDelivery) {
    innings.legalBalls += 1;
    bowlerCard.legalBalls += 1;
  }
  innings.overs = formatOvers(innings.legalBalls);

  if (batterFacesBall) {
    strikerCard.balls += 1;
  }
  if (runsBat > 0) {
    strikerCard.runs += runsBat;
    if (runsBat === 4) strikerCard.fours += 1;
    if (runsBat === 6) strikerCard.sixes += 1;
  }
  strikerCard.strikeRate = calculateStrikeRate(strikerCard.runs, strikerCard.balls);

  bowlerCard.runsConceded += bowlerRunsCharge;
  if (extraType === 'WIDE') bowlerCard.wides += 1;
  if (extraType === 'NO_BALL') bowlerCard.noBalls += 1;
  bowlerCard.overs = formatOvers(bowlerCard.legalBalls);
  bowlerCard.economy = calculateEconomy(bowlerCard.runsConceded, bowlerCard.legalBalls);

  const nextSeq = state.seq + 1;
  let wicketInfo: WicketInfo | null = null;
  let nextStrikerId: string = strikerPlayer.id;
  let nextNonStrikerId: string = nonStrikerPlayer.id;

  // Apply wicket (cannot be bowled/caught/lbw/stumped off a wide/no-ball except run-out or stumped on wide)
  const canDismissOnDelivery =
    delivery.wicket &&
    (isLegalDelivery ||
      delivery.wicket.kind === 'RUN_OUT' ||
      (extraType === 'WIDE' && delivery.wicket.kind === 'STUMPED'));

  const maxWickets = Math.min(10, battersPool.length - 1);

  if (canDismissOnDelivery && delivery.wicket && innings.wickets < maxWickets) {
    const kind = delivery.wicket.kind;
    const fielder = delivery.wicket.fielder ?? null;

    innings.wickets += 1;
    strikerCard.isOut = true;
    strikerCard.isOnStrike = false;
    strikerCard.dismissal = formatDismissalText(kind, bowlerPlayer.name, fielder);

    if (kind !== 'RUN_OUT') {
      bowlerCard.wickets += 1;
    }

    wicketInfo = {
      kind,
      dismissedPlayer: strikerPlayer.name,
      ...(fielder ? { fielder } : {})
    };

    const fowEntry: FallOfWicket = {
      wicketNumber: innings.wickets,
      score: innings.runs,
      overs: innings.overs,
      batterName: strikerPlayer.name,
      seq: nextSeq
    };
    fallOfWickets.push(fowEntry);

    if (innings.wickets < maxWickets) {
      const incomingIndex = innings.nextBatterIndex ?? 2;
      const incomingPlayer = battersPool[incomingIndex];
      if (incomingPlayer) {
        findOrCreateBatter(battingCard, incomingPlayer);
        nextStrikerId = incomingPlayer.id;
        innings.nextBatterIndex = incomingIndex + 1;
      }
    }
  }

  // Rotate strike for odd runs
  if (shouldRotateForRuns) {
    const temp = nextStrikerId;
    nextStrikerId = nextNonStrikerId;
    nextNonStrikerId = temp;
  }

  // Update run rates
  innings.runRate = calculateRunRate(innings.runs, innings.legalBalls);
  innings.requiredRunRate = calculateRequiredRunRate(
    innings.target,
    innings.runs,
    innings.legalBalls,
    state.oversLimit
  );

  // Check completion conditions
  const oversCompleted = innings.legalBalls >= state.oversLimit * 6;
  const allOut = innings.wickets >= maxWickets;
  const targetChased = innings.target !== undefined && innings.runs >= innings.target;
  const inningsCompleted = oversCompleted || allOut || targetChased;
  const overCompleted = isLegalDelivery && innings.legalBalls > 0 && innings.legalBalls % 6 === 0;

  let nextBowlerId = bowlerPlayer.id;
  if (overCompleted && !inningsCompleted) {
    const temp = nextStrikerId;
    nextStrikerId = nextNonStrikerId;
    nextNonStrikerId = temp;

    const completedOverNumber = Math.floor(innings.legalBalls / 6);
    const nextBowler = selectNextBowler(bowlingTeam, bowlerPlayer.id, completedOverNumber);
    findOrCreateBowler(bowlingCard, nextBowler);
    nextBowlerId = nextBowler.id;
  }

  // Reflect on-strike markers in batting card
  for (const entry of battingCard) {
    entry.isOnStrike = !entry.isOut && entry.playerId === nextStrikerId;
  }

  innings.strikerId = nextStrikerId;
  innings.nonStrikerId = nextNonStrikerId;
  innings.bowlerId = nextBowlerId;

  // Store updated innings
  const nextInnings = [...state.innings];
  if (existingIdx >= 0) {
    nextInnings[existingIdx] = innings;
  } else {
    nextInnings.push(innings);
  }

  let nextStatus: MatchStatus = 'LIVE';
  let resultText: string | null = state.resultText;
  let matchCompleted = false;

  if (inningsCompleted) {
    if (inningsNumber === 1) {
      nextStatus = 'INNINGS_BREAK';
    } else {
      matchCompleted = true;
      nextStatus = 'COMPLETED';
      const chaseTarget = innings.target ?? 0;
      if (innings.runs >= chaseTarget) {
        const wicketsLeft = Math.max(0, maxWickets - innings.wickets);
        resultText = `${innings.battingCode} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
      } else if (innings.runs < chaseTarget - 1) {
        const runsMargin = chaseTarget - 1 - innings.runs;
        resultText = `${innings.bowlingCode} won by ${runsMargin} run${runsMargin === 1 ? '' : 's'}`;
      } else {
        resultText = 'Match tied';
      }
    }
  }

  const nextState: EngineMatchState = {
    ...state,
    status: nextStatus,
    innings: nextInnings,
    seq: nextSeq,
    resultText
  };

  const ballEvent: BallEvent = {
    type: 'ball',
    matchId: state.id,
    seq: nextSeq,
    cycle: state.cycle,
    innings: inningsNumber,
    over,
    ballInOver,
    isLegalDelivery,
    runsBat,
    runsExtra,
    extraType,
    runsTotal,
    wicket: wicketInfo,
    score: {
      runs: innings.runs,
      wickets: innings.wickets,
      overs: innings.overs,
      legalBalls: innings.legalBalls
    },
    batter: strikerPlayer.name,
    bowler: bowlerPlayer.name,
    commentary: null,
    commentaryStatus: 'pending',
    commentarySource: null,
    isAiGenerated: false,
    ts: timestamp.toISOString()
  };

  return {
    nextState,
    ballEvent,
    overCompleted,
    inningsCompleted,
    matchCompleted
  };
}
