import { describe, expect, it } from 'vitest';
import {
  applyDelivery,
  beginSecondInnings,
  createInitialInnings,
  type EngineMatchState,
  formatOvers,
  getOneBasedOver,
  startNextCycle
} from '../src/services/cricketEngine.js';
import { DEMO_TEAMS } from '../src/services/demoFixture.js';

function makeState(oversLimit = 5): EngineMatchState {
  return {
    id: 'demo',
    oversLimit,
    status: 'LIVE',
    cycle: 1,
    teams: DEMO_TEAMS,
    currentInnings: 1,
    innings: [createInitialInnings(1, DEMO_TEAMS[0], DEMO_TEAMS[1])],
    seq: 0,
    resultText: null
  };
}

describe('Phase 3: Pure Cricket Scoring Engine', () => {
  it('formats overs and 1-based over numbers accurately', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(1)).toBe('0.1');
    expect(formatOvers(5)).toBe('0.5');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(11)).toBe('1.5');
    expect(getOneBasedOver(0)).toBe(1);
    expect(getOneBasedOver(5)).toBe(1);
    expect(getOneBasedOver(6)).toBe(2);
    expect(getOneBasedOver(29)).toBe(5);
  });

  it('scores 0, 1, 2, 3, 4 and 6 runs with strike rotation and batter stats', () => {
    let state = makeState(5);

    const r0 = applyDelivery(state, { runsBat: 0, extraType: 'NONE' });
    state = r0.nextState;
    expect(r0.ballEvent.runsTotal).toBe(0);
    expect(r0.ballEvent.over).toBe(1);
    expect(r0.ballEvent.ballInOver).toBe(1);

    const r1 = applyDelivery(state, { runsBat: 1, extraType: 'NONE' });
    state = r1.nextState;
    // Odd run rotates strike: non-striker becomes striker
    expect(state.innings[0]?.strikerId).toBe('ind-2');

    const r2 = applyDelivery(state, { runsBat: 2, extraType: 'NONE' });
    state = r2.nextState;
    expect(state.innings[0]?.strikerId).toBe('ind-2');

    const r3 = applyDelivery(state, { runsBat: 3, extraType: 'NONE' });
    state = r3.nextState;
    // Rotates back to ind-1
    expect(state.innings[0]?.strikerId).toBe('ind-1');

    const r4 = applyDelivery(state, { runsBat: 4, extraType: 'NONE' });
    state = r4.nextState;
    const r6 = applyDelivery(state, { runsBat: 6, extraType: 'NONE' });
    state = r6.nextState;

    const inn = state.innings[0]!;
    expect(inn.runs).toBe(16);
    expect(inn.legalBalls).toBe(6);
    expect(inn.overs).toBe('1.0');
    expect(r6.overCompleted).toBe(true);
    expect(inn.runRate).toBe(16);

    const ind1 = inn.battingCard?.find((b) => b.playerId === 'ind-1')!;
    expect(ind1.runs).toBe(11); // 0 + 1 + 4 + 6
    expect(ind1.fours).toBe(1);
    expect(ind1.sixes).toBe(1);
    expect(ind1.balls).toBe(4);
    expect(ind1.strikeRate).toBe(275);

    // End-of-over strike swap + bowler rotation
    expect(inn.strikerId).toBe('ind-2');
    expect(inn.bowlerId).not.toBe(r0.nextState.innings[0]?.bowlerId);
  });

  it('handles illegal deliveries (WIDE, NO_BALL) and extras (BYE, LEG_BYE)', () => {
    let state = makeState(5);

    const wide = applyDelivery(state, { runsBat: 0, extraType: 'WIDE', extraRuns: 1 });
    state = wide.nextState;
    expect(wide.ballEvent.isLegalDelivery).toBe(false);
    expect(state.innings[0]?.legalBalls).toBe(0);
    expect(state.innings[0]?.runs).toBe(1);
    expect(state.innings[0]?.extras?.wides).toBe(1);

    const noBall = applyDelivery(state, { runsBat: 4, extraType: 'NO_BALL' });
    state = noBall.nextState;
    expect(noBall.ballEvent.isLegalDelivery).toBe(false);
    expect(noBall.ballEvent.runsTotal).toBe(5);
    expect(state.innings[0]?.legalBalls).toBe(0);
    expect(state.innings[0]?.runs).toBe(6);
    expect(state.innings[0]?.extras?.noBalls).toBe(1);

    const bye = applyDelivery(state, { runsBat: 0, extraType: 'BYE', extraRuns: 2 });
    state = bye.nextState;
    expect(bye.ballEvent.isLegalDelivery).toBe(true);
    expect(state.innings[0]?.legalBalls).toBe(1);
    expect(state.innings[0]?.runs).toBe(8);
    expect(state.innings[0]?.extras?.byes).toBe(2);

    const legBye = applyDelivery(state, { runsBat: 0, extraType: 'LEG_BYE', extraRuns: 1 });
    state = legBye.nextState;
    expect(legBye.ballEvent.isLegalDelivery).toBe(true);
    expect(state.innings[0]?.legalBalls).toBe(2);
    expect(state.innings[0]?.runs).toBe(9);
    expect(state.innings[0]?.extras?.legByes).toBe(1);

    // Bowler charged ONLY wide (1) + no-ball (5) = 6, NOT byes/leg-byes
    const bowler = state.innings[0]?.bowlingCard?.[0]!;
    expect(bowler.runsConceded).toBe(6);
    expect(bowler.wides).toBe(1);
    expect(bowler.noBalls).toBe(1);
    expect(bowler.legalBalls).toBe(2);
  });

  it('records wickets, dismissal text, fall of wickets, and does not credit RUN_OUT to bowler', () => {
    let state = makeState(5);

    const caught = applyDelivery(state, {
      runsBat: 0,
      extraType: 'NONE',
      wicket: { kind: 'CAUGHT', fielder: 'S. Smith' }
    });
    state = caught.nextState;
    expect(state.innings[0]?.wickets).toBe(1);
    expect(state.innings[0]?.bowlingCard?.[0]?.wickets).toBe(1);
    expect(state.innings[0]?.battingCard?.find((b) => b.playerId === 'ind-1')?.dismissal).toContain(
      'c S. Smith'
    );
    expect(state.innings[0]?.strikerId).toBe('ind-3');
    expect(state.innings[0]?.fallOfWickets).toHaveLength(1);

    const runOut = applyDelivery(state, {
      runsBat: 0,
      extraType: 'NONE',
      wicket: { kind: 'RUN_OUT', fielder: 'G. Maxwell' }
    });
    state = runOut.nextState;
    expect(state.innings[0]?.wickets).toBe(2);
    // Bowler still credited with only 1 wicket (not RUN_OUT)
    expect(state.innings[0]?.bowlingCard?.[0]?.wickets).toBe(1);
    expect(state.innings[0]?.strikerId).toBe('ind-4');
  });

  it('completes innings 1, chases target in innings 2, handles defense/tie, and preserves seq across cycles', () => {
    // 1-over match for concise end-to-end verification
    let state = makeState(1);

    for (let i = 0; i < 6; i++) {
      state = applyDelivery(state, { runsBat: 2, extraType: 'NONE' }).nextState;
    }
    expect(state.status).toBe('INNINGS_BREAK');
    expect(state.innings[0]?.runs).toBe(12);
    expect(state.seq).toBe(6);

    state = beginSecondInnings(state);
    expect(state.status).toBe('LIVE');
    expect(state.currentInnings).toBe(2);
    expect(state.innings[1]?.target).toBe(13);

    // Chase target in 3 balls (6 + 6 + 1 = 13)
    state = applyDelivery(state, { runsBat: 6, extraType: 'NONE' }).nextState;
    state = applyDelivery(state, { runsBat: 6, extraType: 'NONE' }).nextState;
    const winStep = applyDelivery(state, { runsBat: 1, extraType: 'NONE' });
    state = winStep.nextState;

    expect(winStep.matchCompleted).toBe(true);
    expect(state.status).toBe('COMPLETED');
    expect(state.resultText).toBe('AUS won by 10 wickets');
    expect(state.seq).toBe(9);

    // Roll over to cycle 2 without resetting seq
    const nextCycleState = startNextCycle(state);
    expect(nextCycleState.cycle).toBe(2);
    expect(nextCycleState.status).toBe('LIVE');
    expect(nextCycleState.seq).toBe(9);
    expect(nextCycleState.innings[0]?.runs).toBe(0);

    const cycle2Ball1 = applyDelivery(nextCycleState, { runsBat: 4, extraType: 'NONE' });
    expect(cycle2Ball1.ballEvent.cycle).toBe(2);
    expect(cycle2Ball1.ballEvent.seq).toBe(10);

    // Verify tie result
    let tieState = makeState(1);
    for (let i = 0; i < 6; i++) {
      tieState = applyDelivery(tieState, { runsBat: 1, extraType: 'NONE' }).nextState;
    }
    tieState = beginSecondInnings(tieState);
    for (let i = 0; i < 6; i++) {
      tieState = applyDelivery(tieState, { runsBat: 1, extraType: 'NONE' }).nextState;
    }
    expect(tieState.status).toBe('COMPLETED');
    expect(tieState.resultText).toBe('Match tied');

    // Verify runs defense result
    let defenseState = makeState(1);
    for (let i = 0; i < 6; i++) {
      defenseState = applyDelivery(defenseState, { runsBat: 2, extraType: 'NONE' }).nextState;
    }
    defenseState = beginSecondInnings(defenseState);
    for (let i = 0; i < 6; i++) {
      defenseState = applyDelivery(defenseState, { runsBat: 1, extraType: 'NONE' }).nextState;
    }
    expect(defenseState.status).toBe('COMPLETED');
    expect(defenseState.resultText).toBe('IND won by 6 runs');
  });
});
