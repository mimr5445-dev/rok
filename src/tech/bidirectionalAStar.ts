export type GridPresetId = 'chokepoint' | 'maze' | 'islands' | 'blocked';
export type PathAlgoMode = 'bidirectional' | 'unidirectional';

export interface GridPoint {
  x: number;
  y: number;
}

export interface GridSearchStep {
  side: 'fwd' | 'bwd';
  key: string;
}

export interface GridSearchResult {
  path: GridPoint[];
  exploredFwd: Set<string>;
  exploredBwd: Set<string>;
  meetingKey: string | null;
  order: GridSearchStep[];
  exploredTotal: number;
}

export interface GridComparisonResult {
  active: GridSearchResult;
  bidirectionalExplored: number;
  unidirectionalExplored: number;
  explorationSavingPct: number;
}

export const LAB_GRID_COLS = 28;
export const LAB_GRID_ROWS = 18;

export function createEmptyLabGrid(cols = LAB_GRID_COLS, rows = LAB_GRID_ROWS): number[][] {
  const grid: number[][] = [];
  for (let y = 0; y < rows; y++) {
    grid.push(new Array<number>(cols).fill(0));
  }
  return grid;
}

export function buildLabGridPreset(preset: GridPresetId): {
  grid: number[][];
  start: GridPoint;
  goal: GridPoint;
} {
  const grid = createEmptyLabGrid(LAB_GRID_COLS, LAB_GRID_ROWS);
  const start: GridPoint = { x: 2, y: 8 };
  const goal: GridPoint = { x: 25, y: 9 };

  if (preset === 'chokepoint') {
    for (let y = 0; y < LAB_GRID_ROWS; y++) {
      if (y !== 4 && y !== 13) grid[y][13] = 1;
    }
    for (let y = 4; y <= 13; y++) grid[y][19] = 1;
    grid[9][19] = 0;
  } else if (preset === 'maze') {
    for (let x = 5; x <= 22; x += 4) {
      for (let y = 0; y < LAB_GRID_ROWS; y++) {
        if ((x % 8 === 5 && y < 14) || (x % 8 === 1 && y > 3)) {
          grid[y][x] = 1;
        }
      }
    }
  } else if (preset === 'islands') {
    const blocks: ReadonlyArray<readonly [number, number, number, number]> = [
      [7, 3, 4, 5],
      [14, 7, 5, 6],
      [8, 12, 5, 4],
      [20, 2, 3, 6]
    ];
    for (const [bx, by, bw, bh] of blocks) {
      for (let y = by; y < by + bh && y < LAB_GRID_ROWS; y++) {
        for (let x = bx; x < bx + bw && x < LAB_GRID_COLS; x++) {
          grid[y][x] = 1;
        }
      }
    }
  } else if (preset === 'blocked') {
    for (let y = 0; y < LAB_GRID_ROWS; y++) grid[y][14] = 1;
  }

  return { grid, start, goal };
}

function gridKey(x: number, y: number): string {
  return `${x},${y}`;
}

function manhattan(ax: number, ay: number, bx: number, by: number): number {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function getNeighbors4(grid: number[][], x: number, y: number): GridPoint[] {
  const rows = grid.length;
  const cols = rows > 0 ? grid[0].length : 0;
  const out: GridPoint[] = [];
  const dirs: ReadonlyArray<readonly [number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];
  for (let i = 0; i < dirs.length; i++) {
    const nx = x + dirs[i][0];
    const ny = y + dirs[i][1];
    if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && grid[ny][nx] === 0) {
      out.push({ x: nx, y: ny });
    }
  }
  return out;
}

function reconstructGridPath(parentMap: Map<string, string>, endKey: string): GridPoint[] {
  const res: GridPoint[] = [];
  let cur: string | undefined = endKey;
  while (cur) {
    const parts = cur.split(',');
    res.unshift({ x: Number(parts[0]), y: Number(parts[1]) });
    cur = parentMap.get(cur);
  }
  return res;
}

export function solveUnidirectionalGridAStar(
  grid: number[][],
  start: GridPoint,
  goal: GridPoint
): GridSearchResult {
  const sKey = gridKey(start.x, start.y);
  const gKey = gridKey(goal.x, goal.y);
  const open: Array<{ x: number; y: number; f: number }> = [
    { x: start.x, y: start.y, f: manhattan(start.x, start.y, goal.x, goal.y) }
  ];
  const gScore = new Map<string, number>([[sKey, 0]]);
  const parent = new Map<string, string>();
  const closed = new Set<string>();
  const order: GridSearchStep[] = [];

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift()!;
    const ck = gridKey(cur.x, cur.y);
    if (closed.has(ck)) continue;
    closed.add(ck);
    order.push({ side: 'fwd', key: ck });
    if (ck === gKey) {
      return {
        path: reconstructGridPath(parent, gKey),
        exploredFwd: closed,
        exploredBwd: new Set<string>(),
        meetingKey: null,
        order,
        exploredTotal: closed.size
      };
    }
    const nb = getNeighbors4(grid, cur.x, cur.y);
    for (let i = 0; i < nb.length; i++) {
      const n = nb[i];
      const nk = gridKey(n.x, n.y);
      if (closed.has(nk)) continue;
      const tg = (gScore.get(ck) ?? 0) + 1;
      const existing = gScore.get(nk);
      if (existing === undefined || tg < existing) {
        gScore.set(nk, tg);
        parent.set(nk, ck);
        open.push({ x: n.x, y: n.y, f: tg + manhattan(n.x, n.y, goal.x, goal.y) });
      }
    }
  }

  return {
    path: [],
    exploredFwd: closed,
    exploredBwd: new Set<string>(),
    meetingKey: null,
    order,
    exploredTotal: closed.size
  };
}

export function solveBidirectionalGridAStar(
  grid: number[][],
  start: GridPoint,
  goal: GridPoint
): GridSearchResult {
  const sKey = gridKey(start.x, start.y);
  const gKey = gridKey(goal.x, goal.y);
  if (sKey === gKey) {
    const single = new Set<string>([sKey]);
    return {
      path: [{ ...start }],
      exploredFwd: single,
      exploredBwd: new Set<string>(),
      meetingKey: sKey,
      order: [{ side: 'fwd', key: sKey }],
      exploredTotal: 1
    };
  }

  interface OpenNode {
    x: number;
    y: number;
    f: number;
    h: number;
  }

  const hStart = manhattan(start.x, start.y, goal.x, goal.y);
  const openF: OpenNode[] = [{ x: start.x, y: start.y, f: hStart, h: hStart }];
  const openB: OpenNode[] = [{ x: goal.x, y: goal.y, f: hStart, h: hStart }];
  const gF = new Map<string, number>([[sKey, 0]]);
  const gB = new Map<string, number>([[gKey, 0]]);
  const pF = new Map<string, string>();
  const pB = new Map<string, string>();
  const closedF = new Set<string>();
  const closedB = new Set<string>();
  const order: GridSearchStep[] = [];

  let bestCost = Infinity;
  let meet: string | null = null;

  const peekBest = (open: OpenNode[], closed: Set<string>): OpenNode | undefined => {
    open.sort((a, b) => a.f - b.f || a.h - b.h);
    while (open.length > 0 && closed.has(gridKey(open[0].x, open[0].y))) {
      open.shift();
    }
    return open[0];
  };

  while (openF.length > 0 && openB.length > 0) {
    const topF = peekBest(openF, closedF);
    const topB = peekBest(openB, closedB);
    if (!topF || !topB) break;
    if (meet && Math.max(topF.f, topB.f) >= bestCost) {
      break;
    }

    const expandForward = openF.length <= openB.length;
    if (expandForward) {
      const cf = openF.shift()!;
      const cfk = gridKey(cf.x, cf.y);
      closedF.add(cfk);
      order.push({ side: 'fwd', key: cfk });
      if (closedB.has(cfk)) {
        const total = (gF.get(cfk) ?? 0) + (gB.get(cfk) ?? 0);
        if (total < bestCost) {
          bestCost = total;
          meet = cfk;
        }
      }
      const nb = getNeighbors4(grid, cf.x, cf.y);
      for (let i = 0; i < nb.length; i++) {
        const n = nb[i];
        const nk = gridKey(n.x, n.y);
        if (closedF.has(nk)) continue;
        const tg = (gF.get(cfk) ?? 0) + 1;
        const curG = gF.get(nk);
        if (curG === undefined || tg < curG) {
          gF.set(nk, tg);
          pF.set(nk, cfk);
          const h = manhattan(n.x, n.y, goal.x, goal.y);
          openF.push({ x: n.x, y: n.y, f: tg + h, h });
          const otherG = gB.get(nk);
          if (otherG !== undefined && tg + otherG < bestCost) {
            bestCost = tg + otherG;
            meet = nk;
          }
        }
      }
    } else {
      const cb = openB.shift()!;
      const cbk = gridKey(cb.x, cb.y);
      closedB.add(cbk);
      order.push({ side: 'bwd', key: cbk });
      if (closedF.has(cbk)) {
        const total = (gF.get(cbk) ?? 0) + (gB.get(cbk) ?? 0);
        if (total < bestCost) {
          bestCost = total;
          meet = cbk;
        }
      }
      const nb = getNeighbors4(grid, cb.x, cb.y);
      for (let i = 0; i < nb.length; i++) {
        const n = nb[i];
        const nk = gridKey(n.x, n.y);
        if (closedB.has(nk)) continue;
        const tg = (gB.get(cbk) ?? 0) + 1;
        const curG = gB.get(nk);
        if (curG === undefined || tg < curG) {
          gB.set(nk, tg);
          pB.set(nk, cbk);
          const h = manhattan(n.x, n.y, start.x, start.y);
          openB.push({ x: n.x, y: n.y, f: tg + h, h });
          const otherG = gF.get(nk);
          if (otherG !== undefined && tg + otherG < bestCost) {
            bestCost = tg + otherG;
            meet = nk;
          }
        }
      }
    }
  }

  let path: GridPoint[] = [];
  if (meet) {
    const left = reconstructGridPath(pF, meet);
    const right = reconstructGridPath(pB, meet).reverse().slice(1);
    path = left.concat(right);
  }

  return {
    path,
    exploredFwd: closedF,
    exploredBwd: closedB,
    meetingKey: meet,
    order,
    exploredTotal: closedF.size + closedB.size
  };
}

export function compareGridAlgorithms(
  grid: number[][],
  start: GridPoint,
  goal: GridPoint,
  activeAlgo: PathAlgoMode
): GridComparisonResult {
  const std = solveUnidirectionalGridAStar(grid, start, goal);
  const bi = solveBidirectionalGridAStar(grid, start, goal);
  const savingPct = std.exploredTotal > 0
    ? Math.round(((std.exploredTotal - bi.exploredTotal) / std.exploredTotal) * 100)
    : 0;
  return {
    active: activeAlgo === 'bidirectional' ? bi : std,
    bidirectionalExplored: bi.exploredTotal,
    unidirectionalExplored: std.exploredTotal,
    explorationSavingPct: savingPct
  };
}
