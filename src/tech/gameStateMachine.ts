export type GameLifecycleState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';

export type BodyDatasetState = 'title' | 'playing' | 'paused' | 'gameover';

export interface RunSummarySnapshot {
  outcome: 'victory' | 'defeat' | 'summary';
  simTimeSec: number;
  tick: number;
  entityCount: number;
  executedSteps: number;
  totalSteps: number;
  checksumHex: string;
}

export function mapLifecycleToBodyState(state: GameLifecycleState): BodyDatasetState {
  switch (state) {
    case 'TITLE_MENU':
      return 'title';
    case 'PLAYING':
      return 'playing';
    case 'PAUSED':
      return 'paused';
    case 'ROUND_SUMMARY':
    case 'GAME_OVER':
      return 'gameover';
  }
}

export function isAutostartEnabled(search?: string): boolean {
  const query = search !== undefined
    ? search
    : typeof window !== 'undefined'
      ? window.location.search
      : '';
  if (!query) return false;
  const params = new URLSearchParams(query);
  return params.get('autostart') === '1' || params.get('autostart') === 'true';
}

export class GameStateMachine {
  private state: GameLifecycleState;
  private snapshot: RunSummarySnapshot | null = null;
  private listeners = new Set<(state: GameLifecycleState, snapshot: RunSummarySnapshot | null) => void>();

  constructor(initialState: GameLifecycleState = 'TITLE_MENU') {
    this.state = initialState;
  }

  get current(): GameLifecycleState {
    return this.state;
  }

  get bodyState(): BodyDatasetState {
    return mapLifecycleToBodyState(this.state);
  }

  get summarySnapshot(): RunSummarySnapshot | null {
    return this.snapshot;
  }

  subscribe(cb: (state: GameLifecycleState, snapshot: RunSummarySnapshot | null) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit(): void {
    for (const cb of this.listeners) {
      cb(this.state, this.snapshot);
    }
  }

  startGame(): void {
    this.snapshot = null;
    this.state = 'PLAYING';
    this.emit();
  }

  pauseGame(): void {
    if (this.state !== 'PLAYING') return;
    this.state = 'PAUSED';
    this.emit();
  }

  resumeGame(): void {
    if (this.state !== 'PAUSED') return;
    this.state = 'PLAYING';
    this.emit();
  }

  togglePause(): void {
    if (this.state === 'PLAYING') this.pauseGame();
    else if (this.state === 'PAUSED') this.resumeGame();
  }

  finishRun(snapshot: RunSummarySnapshot): void {
    this.snapshot = { ...snapshot };
    this.state = snapshot.outcome === 'defeat' ? 'GAME_OVER' : 'ROUND_SUMMARY';
    this.emit();
  }

  returnToTitle(): void {
    this.snapshot = null;
    this.state = 'TITLE_MENU';
    this.emit();
  }
}
