import { Order } from '../core/types';

export type CommandSource = 'player' | 'scenario' | 'ai' | 'system';

export interface ScheduledCommand {
  seq: number;
  source: CommandSource;
  issuedTick: number;
  execTick: number;
  order: Order;
}

export interface CommandBusSnapshot {
  pendingCount: number;
  totalDispatched: number;
  totalExecuted: number;
  lookaheadQ: number;
  nextBlockingFrame: number;
  lockstepBlocked: boolean;
}

/**
 * Unified CommandController / CommandBus for deterministic order scheduling.
 * Supports immediate local sandbox execution (lookaheadQ = 0) or Lockstep (T + Q).
 */
export class CommandBus {
  private seqCounter = 0;
  private pending: ScheduledCommand[] = [];
  private history: ScheduledCommand[] = [];
  private totalExecuted = 0;
  public lookaheadQ: number;
  public nextBlockingFrame: number;
  public stalled = false;

  constructor(lookaheadQ = 0) {
    this.lookaheadQ = Math.max(0, Math.floor(lookaheadQ));
    this.nextBlockingFrame = this.lookaheadQ;
  }

  reset(lookaheadQ = this.lookaheadQ): void {
    this.seqCounter = 0;
    this.pending = [];
    this.history = [];
    this.totalExecuted = 0;
    this.lookaheadQ = Math.max(0, Math.floor(lookaheadQ));
    this.nextBlockingFrame = this.lookaheadQ;
    this.stalled = false;
  }

  dispatch(
    order: Order,
    currentTick: number,
    options?: { delayTicks?: number; source?: CommandSource }
  ): ScheduledCommand {
    const delay = options?.delayTicks !== undefined
      ? Math.max(0, Math.floor(options.delayTicks))
      : this.lookaheadQ;
    const entry: ScheduledCommand = {
      seq: ++this.seqCounter,
      source: options?.source ?? 'player',
      issuedTick: currentTick,
      execTick: currentTick + delay,
      order
    };
    this.pending.push(entry);
    return entry;
  }

  /**
   * Step 02: Lockstep blocking gate check.
   * Returns true if simulation is allowed to advance to `nextTick`.
   */
  canAdvance(currentTick: number): boolean {
    if (!this.stalled) {
      this.nextBlockingFrame = Math.max(this.nextBlockingFrame, currentTick + this.lookaheadQ);
      return true;
    }
    return currentTick < this.nextBlockingFrame;
  }

  /**
   * Step 04: Drain all commands scheduled at or before `targetTick` in deterministic sequence order.
   */
  drainDueCommands(targetTick: number): ScheduledCommand[] {
    if (this.pending.length === 0) return [];
    const due: ScheduledCommand[] = [];
    const remaining: ScheduledCommand[] = [];

    for (let i = 0; i < this.pending.length; i++) {
      const item = this.pending[i];
      if (item.execTick <= targetTick) {
        due.push(item);
      } else {
        remaining.push(item);
      }
    }

    if (due.length > 1) {
      due.sort((a, b) => a.execTick - b.execTick || a.seq - b.seq);
    }

    this.pending = remaining;
    for (let i = 0; i < due.length; i++) {
      this.totalExecuted++;
      this.history.push(due[i]);
      if (this.history.length > 200) {
        this.history.shift();
      }
    }
    return due;
  }

  getPending(): readonly ScheduledCommand[] {
    return this.pending;
  }

  getHistory(): readonly ScheduledCommand[] {
    return this.history;
  }

  getSnapshot(currentTick: number): CommandBusSnapshot {
    return {
      pendingCount: this.pending.length,
      totalDispatched: this.seqCounter,
      totalExecuted: this.totalExecuted,
      lookaheadQ: this.lookaheadQ,
      nextBlockingFrame: this.nextBlockingFrame,
      lockstepBlocked: !this.canAdvance(currentTick)
    };
  }
}
