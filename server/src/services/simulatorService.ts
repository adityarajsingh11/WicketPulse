import { randomUUID } from 'node:crypto';
import type { Match } from '@shared/types';
import { HTTP_STATUS } from '../constants/httpStatus.js';
import { MatchModel, toPublicMatch } from '../models/Match.js';
import { AppError } from '../utils/AppError.js';
import { DEMO_MATCH_ID, ensureDemoMatch } from './demoFixture.js';
import { stepMatchSimulation } from './liveMatchService.js';

const LEASE_TTL_MS = 12_000;

interface ActiveSimulatorLoop {
  matchId: string;
  intervalMs: number;
  timer: NodeJS.Timeout;
  isTicking: boolean;
}

export interface SimulatorStatus {
  matchId: string;
  running: boolean;
  intervalMs: number;
}

export class MatchSimulatorManager {
  public readonly instanceId: string;
  private readonly loops = new Map<string, ActiveSimulatorLoop>();

  constructor(instanceId: string = `sim-${randomUUID()}`) {
    this.instanceId = instanceId;
  }

  public isRunning(matchId: string): boolean {
    return this.loops.has(matchId);
  }

  public getStatus(matchId: string, defaultIntervalMs = 3000): SimulatorStatus {
    const entry = this.loops.get(matchId);
    return {
      matchId,
      running: Boolean(entry),
      intervalMs: entry?.intervalMs ?? defaultIntervalMs
    };
  }

  /**
   * Acquires or renews a MongoDB-backed lease so duplicate backend instances cannot simulate the same match.
   */
  public async acquireLease(matchId: string, intervalMs: number): Promise<boolean> {
    const now = new Date();
    const leaseUntil = new Date(now.getTime() + LEASE_TTL_MS);

    const acquired = await MatchModel.findOneAndUpdate(
      {
        _id: matchId,
        $or: [
          { 'simulator.ownerInstanceId': null },
          { 'simulator.ownerInstanceId': this.instanceId },
          { 'simulator.leaseUntil': null },
          { 'simulator.leaseUntil': { $lt: now } }
        ]
      },
      {
        $set: {
          'simulator.active': true,
          'simulator.intervalMs': intervalMs,
          'simulator.ownerInstanceId': this.instanceId,
          'simulator.leaseUntil': leaseUntil
        }
      },
      { new: true }
    );

    return Boolean(acquired);
  }

  public async releaseLease(matchId: string): Promise<void> {
    await MatchModel.updateOne(
      { _id: matchId, 'simulator.ownerInstanceId': this.instanceId },
      {
        $set: {
          'simulator.active': false,
          'simulator.ownerInstanceId': null,
          'simulator.leaseUntil': null
        }
      }
    );
  }

  public async start(matchId: string, intervalMs = 3000): Promise<SimulatorStatus> {
    const existingMatch = await MatchModel.findById(matchId)
      .select('provider sourceType')
      .lean();
    if (!existingMatch) {
      throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
    }

    // Strict source isolation: never acquire a lease or start a loop for a real external API match
    // Use Boolean(existingMatch.provider) so legacy documents where `provider` is undefined are treated as simulator matches
    if (
      Boolean(existingMatch.provider) ||
      existingMatch.sourceType === 'REAL_API' ||
      existingMatch.sourceType === 'API_UNAVAILABLE'
    ) {
      throw new AppError(
        `Match "${matchId}" is backed by an external real cricket data provider and cannot be simulated`,
        HTTP_STATUS.CONFLICT,
        'REAL_MATCH_SIMULATION_FORBIDDEN'
      );
    }

    // Prevent duplicate loops for the same match in this process
    if (this.loops.has(matchId)) {
      return this.getStatus(matchId, intervalMs);
    }

    const safeIntervalMs = Math.max(500, Math.min(3000, Math.floor(intervalMs)));
    const leaseAcquired = await this.acquireLease(matchId, safeIntervalMs);
    if (!leaseAcquired) {
      throw new AppError(
        `Simulator for match "${matchId}" is already running on another instance`,
        HTTP_STATUS.CONFLICT,
        'SIMULATOR_ALREADY_RUNNING'
      );
    }

    const entry: ActiveSimulatorLoop = {
      matchId,
      intervalMs: safeIntervalMs,
      isTicking: false,
      timer: setInterval(() => {
        void this.executeTick(entry);
      }, safeIntervalMs)
    };
    entry.timer.unref?.();

    this.loops.set(matchId, entry);
    return {
      matchId,
      running: true,
      intervalMs: safeIntervalMs
    };
  }

  private async executeTick(entry: ActiveSimulatorLoop): Promise<void> {
    if (entry.isTicking || !this.loops.has(entry.matchId)) {
      return;
    }

    entry.isTicking = true;
    try {
      const stillOwned = await this.acquireLease(entry.matchId, entry.intervalMs);
      if (!stillOwned) {
        console.warn(
          `[SIM] Lost lease for match "${entry.matchId}". Stopping local simulator loop.`
        );
        this.clearLocalTimer(entry.matchId);
        return;
      }

      const result = await stepMatchSimulation(entry.matchId, {
        allowCycleRollover: entry.matchId === DEMO_MATCH_ID
      });

      if (result.matchCompleted) {
        console.log(
          `[SIM] Match "${entry.matchId}" cycle ${result.ballEvent.cycle} completed: ${result.match.resultText} (seq=${result.ballEvent.seq}). Next tick begins new cycle.`
        );
      } else if (result.inningsCompleted) {
        console.log(
          `[SIM] Match "${entry.matchId}" cycle ${result.ballEvent.cycle} innings 1 completed at ${result.ballEvent.score.runs}/${result.ballEvent.score.wickets} (seq=${result.ballEvent.seq}).`
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[SIM] Tick failed for match "${entry.matchId}": ${message}`);
    } finally {
      entry.isTicking = false;
    }
  }

  private clearLocalTimer(matchId: string): void {
    const entry = this.loops.get(matchId);
    if (!entry) return;
    clearInterval(entry.timer);
    this.loops.delete(matchId);
  }

  public async pause(matchId: string): Promise<SimulatorStatus> {
    const existing = this.loops.get(matchId);
    const intervalMs = existing?.intervalMs ?? 3000;
    this.clearLocalTimer(matchId);
    await this.releaseLease(matchId);
    return {
      matchId,
      running: false,
      intervalMs
    };
  }

  public async stopAll(): Promise<void> {
    const matchIds = [...this.loops.keys()];
    for (const matchId of matchIds) {
      this.clearLocalTimer(matchId);
      try {
        await this.releaseLease(matchId);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[SIM] Failed to release lease for "${matchId}": ${message}`);
      }
    }
  }

  public async bootstrapDemoSimulator(intervalMs = 3000): Promise<void> {
    await ensureDemoMatch(intervalMs);
    const status = await this.start(DEMO_MATCH_ID, intervalMs);
    console.log(
      `[SIM] Demo simulator active for match "${status.matchId}" (every ${status.intervalMs}ms).`
    );
  }

  public async getMatchSnapshot(matchId: string): Promise<Match> {
    const doc = await MatchModel.findById(matchId);
    if (!doc) {
      throw new AppError(`Match "${matchId}" not found`, HTTP_STATUS.NOT_FOUND, 'MATCH_NOT_FOUND');
    }
    return toPublicMatch(doc);
  }
}

export const simulatorManager = new MatchSimulatorManager();
