import { Domain, MapPack, NavCell, Point } from '../core/types';

export function isWalkable(cell: NavCell, domain: Domain): boolean {
  if (domain === 'air') return true;
  if (domain === 'land') return cell === 0 || cell === 3;
  if (domain === 'sea') return cell === 1 || cell === 3;
  return false;
}

export function findNearestWalkable(
  map: MapPack,
  gx: number,
  gy: number,
  domain: Domain,
  maxRadius: number,
  refPt?: Point
): [number, number] | null {
  const clamp = (v: number, max: number) => Math.max(0, Math.min(max - 1, v));
  const sx = clamp(gx, map.cols);
  const sy = clamp(gy, map.rows);
  if (isWalkable(map.navGrid[sy * map.cols + sx], domain)) return [sx, sy];

  const refX = refPt ? refPt.x : (sx + 0.5) * map.cellSize;
  const refY = refPt ? refPt.y : (sy + 0.5) * map.cellSize;

  let best: [number, number] | null = null;
  let bestDist2 = Infinity;

  const yMin = Math.max(0, sy - maxRadius);
  const yMax = Math.min(map.rows - 1, sy + maxRadius);
  const xMin = Math.max(0, sx - maxRadius);
  const xMax = Math.min(map.cols - 1, sx + maxRadius);

  for (let ny = yMin; ny <= yMax; ny++) {
    const cy = (ny + 0.5) * map.cellSize;
    const dyPx = cy - refY;
    for (let nx = xMin; nx <= xMax; nx++) {
      if (!isWalkable(map.navGrid[ny * map.cols + nx], domain)) continue;
      const cx = (nx + 0.5) * map.cellSize;
      const dxPx = cx - refX;
      const d2 = dxPx * dxPx + dyPx * dyPx;
      if (d2 < bestDist2) {
        bestDist2 = d2;
        best = [nx, ny];
      }
    }
  }
  return best;
}

export function isPointNearWalkable(map: MapPack, pt: Point, domain: Domain, maxRadius = 2): boolean {
  if (domain === 'air') return true;
  const gx = Math.floor(pt.x / map.cellSize);
  const gy = Math.floor(pt.y / map.cellSize);
  return findNearestWalkable(map, gx, gy, domain, maxRadius, pt) !== null;
}

export function hasLineOfSight(map: MapPack, a: Point, b: Point, domain: Domain): boolean {
  if (domain === 'air') return true;
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const stepSize = Math.max(1.25, map.cellSize * 0.22);
  const steps = Math.max(1, Math.ceil(dist / stepSize));
  const nx = dist > 0.001 ? -(b.y - a.y) / dist : 0;
  const ny = dist > 0.001 ? (b.x - a.x) / dist : 0;
  const pad = domain === 'sea' ? Math.max(2.6, map.cellSize * 0.52) : Math.min(3.0, map.cellSize * 0.22);
  const canalPad = domain === 'sea' ? Math.max(1.2, map.cellSize * 0.24) : Math.min(2.0, map.cellSize * 0.14);

  const cellAtGrid = (gx: number, gy: number): NavCell | -1 => {
    if (gx < 0 || gy < 0 || gx >= map.cols || gy >= map.rows) return -1;
    return map.navGrid[gy * map.cols + gx];
  };
  const cellAt = (px: number, py: number): NavCell | -1 =>
    cellAtGrid(Math.floor(px / map.cellSize), Math.floor(py / map.cellSize));

  const checkPt = (px: number, py: number) => {
    const c = cellAt(px, py);
    return c !== -1 && isWalkable(c, domain);
  };

  let prevGx = -1;
  let prevGy = -1;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const gx = Math.floor(x / map.cellSize);
    const gy = Math.floor(y / map.cellSize);
    const c = cellAtGrid(gx, gy);
    if (c === -1 || !isWalkable(c, domain)) return false;

    // منع قص زوايا اليابسة عند الانتقال القطري بين خليتين متجاورتين
    if (prevGx !== -1 && gx !== prevGx && gy !== prevGy) {
      const c1 = cellAtGrid(gx, prevGy);
      const c2 = cellAtGrid(prevGx, gy);
      if (c1 === -1 || !isWalkable(c1, domain) || c2 === -1 || !isWalkable(c2, domain)) {
        return false;
      }
    }
    prevGx = gx;
    prevGy = gy;

    // هامش أمان جانبي (في الجزء الداخلي من القطعة لتجنب رفض السواحل المشروعة عند نقطتي البداية والنهاية)
    const effectivePad = c === 3 ? canalPad : pad;
    const distFromStart = t * dist;
    const distToEnd = (1 - t) * dist;
    if (i > 0 && i < steps && distFromStart > effectivePad && distToEnd > effectivePad) {
      if (
        !checkPt(x + nx * effectivePad, y + ny * effectivePad) ||
        !checkPt(x - nx * effectivePad, y - ny * effectivePad)
      ) {
        return false;
      }
    }
  }
  return true;
}

export function smoothPath(map: MapPack, from: Point, rawPath: Point[], domain: Domain): Point[] {
  if (rawPath.length <= 1 || domain === 'air') return rawPath;
  const out: Point[] = [];
  let anchor = from;
  let i = 0;
  while (i < rawPath.length) {
    let furthest = i;
    for (let j = rawPath.length - 1; j > i; j--) {
      if (hasLineOfSight(map, anchor, rawPath[j], domain)) {
        furthest = j;
        break;
      }
    }
    out.push(rawPath[furthest]);
    anchor = rawPath[furthest];
    i = furthest + 1;
  }
  return out;
}

class MinHeap {
  private data: number[] = [];
  constructor(private score: Float32Array) {}

  get size(): number {
    return this.data.length;
  }

  peek(): number {
    return this.data[0];
  }

  peekScore(): number {
    return this.score[this.data[0]];
  }

  push(node: number): void {
    this.data.push(node);
    let i = this.data.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.score[this.data[p]] <= this.score[this.data[i]]) break;
      [this.data[p], this.data[i]] = [this.data[i], this.data[p]];
      i = p;
    }
  }

  pop(): number {
    const top = this.data[0];
    const last = this.data.pop()!;
    if (this.data.length > 0) {
      this.data[0] = last;
      let i = 0;
      const n = this.data.length;
      while (true) {
        let smallest = i;
        const l = i * 2 + 1;
        const r = l + 1;
        if (l < n && this.score[this.data[l]] < this.score[this.data[smallest]]) smallest = l;
        if (r < n && this.score[this.data[r]] < this.score[this.data[smallest]]) smallest = r;
        if (smallest === i) break;
        [this.data[i], this.data[smallest]] = [this.data[smallest], this.data[i]];
        i = smallest;
      }
    }
    return top;
  }
}

interface CachedDomainComponents {
  hash: number;
  cols: number;
  rows: number;
  land: Int32Array | null;
  sea: Int32Array | null;
}

const domainComponentCache = new WeakMap<NavCell[], CachedDomainComponents>();

function hashNavGrid(navGrid: NavCell[]): number {
  let h = navGrid.length | 0;
  for (let i = 0; i < navGrid.length; i++) {
    h = (Math.imul(h, 31) + navGrid[i]) | 0;
  }
  return h;
}

function buildDomainComponents(map: MapPack, domain: 'land' | 'sea'): Int32Array {
  const { cols, rows, navGrid } = map;
  const total = cols * rows;
  const comp = new Int32Array(total);
  const queue = new Int32Array(total);
  let compId = 0;

  for (let start = 0; start < total; start++) {
    if (comp[start] !== 0 || !isWalkable(navGrid[start], domain)) continue;
    compId++;
    comp[start] = compId;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    while (head < tail) {
      const curr = queue[head++];
      const cx = curr % cols;
      const cy = (curr - cx) / cols;
      if (cx + 1 < cols) {
        const n = curr + 1;
        if (comp[n] === 0 && isWalkable(navGrid[n], domain)) {
          comp[n] = compId;
          queue[tail++] = n;
        }
      }
      if (cx > 0) {
        const n = curr - 1;
        if (comp[n] === 0 && isWalkable(navGrid[n], domain)) {
          comp[n] = compId;
          queue[tail++] = n;
        }
      }
      if (cy + 1 < rows) {
        const n = curr + cols;
        if (comp[n] === 0 && isWalkable(navGrid[n], domain)) {
          comp[n] = compId;
          queue[tail++] = n;
        }
      }
      if (cy > 0) {
        const n = curr - cols;
        if (comp[n] === 0 && isWalkable(navGrid[n], domain)) {
          comp[n] = compId;
          queue[tail++] = n;
        }
      }
    }
  }
  return comp;
}

function getDomainComponents(map: MapPack, domain: 'land' | 'sea'): Int32Array {
  const hash = hashNavGrid(map.navGrid);
  let entry = domainComponentCache.get(map.navGrid);
  if (!entry || entry.hash !== hash || entry.cols !== map.cols || entry.rows !== map.rows) {
    entry = { hash, cols: map.cols, rows: map.rows, land: null, sea: null };
    domainComponentCache.set(map.navGrid, entry);
  }
  if (domain === 'land') {
    if (!entry.land) entry.land = buildDomainComponents(map, 'land');
    return entry.land;
  }
  if (!entry.sea) entry.sea = buildDomainComponents(map, 'sea');
  return entry.sea;
}

export function findPath(map: MapPack, from: Point, to: Point, domain: Domain): Point[] {
  if (domain === 'air') return [{ ...to }];

  const startRaw: [number, number] = [Math.floor(from.x / map.cellSize), Math.floor(from.y / map.cellSize)];
  const endRaw: [number, number] = [Math.floor(to.x / map.cellSize), Math.floor(to.y / map.cellSize)];

  const startRadius = Math.max(4, Math.ceil(32 / map.cellSize));
  const goalRadius = Math.max(1, Math.round(8 / map.cellSize));

  const start = findNearestWalkable(map, startRaw[0], startRaw[1], domain, startRadius, from);
  // للهدف: نسمح بالتقاط الساحل الملاصق فقط، أما عرض البحر للدبابة فيُرفض!
  const goal = findNearestWalkable(map, endRaw[0], endRaw[1], domain, goalRadius, to);
  if (!start || !goal) return [];

  const idx = (x: number, y: number) => y * map.cols + x;
  const sIdx = idx(start[0], start[1]);
  const gIdx = idx(goal[0], goal[1]);

  if (domain === 'land' || domain === 'sea') {
    const comps = getDomainComponents(map, domain);
    if (comps[sIdx] === 0 || comps[sIdx] !== comps[gIdx]) {
      return [];
    }
  }

  const rawGoalValid =
    endRaw[0] >= 0 &&
    endRaw[0] < map.cols &&
    endRaw[1] >= 0 &&
    endRaw[1] < map.rows &&
    isWalkable(map.navGrid[idx(endRaw[0], endRaw[1])], domain);
  const goalWorld = {
    x: (goal[0] + 0.5) * map.cellSize,
    y: (goal[1] + 0.5) * map.cellSize
  };
  const finalTarget = rawGoalValid ? { ...to } : goalWorld;

  if (sIdx === gIdx) {
    return [finalTarget];
  }

  const total = map.cols * map.rows;
  const gF = new Float32Array(total).fill(Infinity);
  const fF = new Float32Array(total).fill(Infinity);
  const parentF = new Int32Array(total).fill(-1);
  const closedF = new Uint8Array(total);
  const heapF = new MinHeap(fF);

  const gB = new Float32Array(total).fill(Infinity);
  const fB = new Float32Array(total).fill(Infinity);
  const parentB = new Int32Array(total).fill(-1);
  const closedB = new Uint8Array(total);
  const heapB = new MinHeap(fB);

  const hInit = Math.hypot(goal[0] - start[0], goal[1] - start[1]);
  gF[sIdx] = 0;
  fF[sIdx] = hInit;
  heapF.push(sIdx);

  gB[gIdx] = 0;
  fB[gIdx] = hInit;
  heapB.push(gIdx);

  const dirs: ReadonlyArray<readonly [number, number, number]> = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, Math.SQRT2],
    [-1, 1, Math.SQRT2],
    [1, -1, Math.SQRT2],
    [-1, -1, Math.SQRT2]
  ];

  // تكلفة إضافية متناظرة قرب السواحل للسفن دون إغلاق المضايق
  const isSea = domain === 'sea';
  const cellPenalty = isSea ? new Float32Array(total) : null;
  if (cellPenalty) {
    cellPenalty.fill(-1);
  }
  const getCellCoastPenalty = (cellIdx: number, nx: number, ny: number): number => {
    if (!cellPenalty) return 0;
    if (cellIdx === sIdx || cellIdx === gIdx) return 0;
    const cached = cellPenalty[cellIdx];
    if (cached >= 0) return cached;
    let penalty = 0;
    if (map.navGrid[cellIdx] === 1) {
      for (let oy = -1; oy <= 1 && penalty === 0; oy++) {
        const ay = ny + oy;
        if (ay < 0 || ay >= map.rows) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const ax = nx + ox;
          if (ax >= 0 && ax < map.cols) {
            const adj = map.navGrid[idx(ax, ay)];
            if (adj === 0 || adj === 2) {
              penalty = 0.9;
              break;
            }
          }
        }
      }
    }
    cellPenalty[cellIdx] = penalty;
    return penalty;
  };

  let bestCost = Infinity;
  let meetIdx = -1;

  const pruneTop = (heap: MinHeap, closed: Uint8Array) => {
    while (heap.size > 0 && closed[heap.peek()]) {
      heap.pop();
    }
  };

  // البحث ثنائي الاتجاه (Bidirectional A*) مع توازن الجبهتين
  while (heapF.size > 0 && heapB.size > 0) {
    pruneTop(heapF, closedF);
    pruneTop(heapB, closedB);
    if (heapF.size === 0 || heapB.size === 0) break;

    if (meetIdx !== -1 && Math.max(heapF.peekScore(), heapB.peekScore()) >= bestCost) {
      break;
    }

    const expandFwd = heapF.size <= heapB.size;
    if (expandFwd) {
      const curr = heapF.pop();
      if (closedF[curr]) continue;
      closedF[curr] = 1;

      if (closedB[curr]) {
        const totalCost = gF[curr] + gB[curr];
        if (totalCost < bestCost) {
          bestCost = totalCost;
          meetIdx = curr;
        }
      }

      const cx = curr % map.cols;
      const cy = (curr - cx) / map.cols;
      const penU = getCellCoastPenalty(curr, cx, cy);

      for (let d = 0; d < dirs.length; d++) {
        const [dx, dy, baseCost] = dirs[d];
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= map.cols || ny >= map.rows) continue;
        const nIdx = idx(nx, ny);
        const nCell = map.navGrid[nIdx];
        if (closedF[nIdx] || !isWalkable(nCell, domain)) continue;
        if (dx !== 0 && dy !== 0) {
          if (
            !isWalkable(map.navGrid[idx(cx + dx, cy)], domain) ||
            !isWalkable(map.navGrid[idx(cx, cy + dy)], domain)
          ) {
            continue;
          }
        }

        const tentative = gF[curr] + baseCost + penU + getCellCoastPenalty(nIdx, nx, ny);
        if (tentative < gF[nIdx]) {
          parentF[nIdx] = curr;
          gF[nIdx] = tentative;
          fF[nIdx] = tentative + Math.hypot(goal[0] - nx, goal[1] - ny);
          heapF.push(nIdx);
          if (gB[nIdx] < Infinity && tentative + gB[nIdx] < bestCost) {
            bestCost = tentative + gB[nIdx];
            meetIdx = nIdx;
          }
        }
      }
    } else {
      const curr = heapB.pop();
      if (closedB[curr]) continue;
      closedB[curr] = 1;

      if (closedF[curr]) {
        const totalCost = gF[curr] + gB[curr];
        if (totalCost < bestCost) {
          bestCost = totalCost;
          meetIdx = curr;
        }
      }

      const cx = curr % map.cols;
      const cy = (curr - cx) / map.cols;
      const penU = getCellCoastPenalty(curr, cx, cy);

      for (let d = 0; d < dirs.length; d++) {
        const [dx, dy, baseCost] = dirs[d];
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= map.cols || ny >= map.rows) continue;
        const nIdx = idx(nx, ny);
        const nCell = map.navGrid[nIdx];
        if (closedB[nIdx] || !isWalkable(nCell, domain)) continue;
        if (dx !== 0 && dy !== 0) {
          if (
            !isWalkable(map.navGrid[idx(cx + dx, cy)], domain) ||
            !isWalkable(map.navGrid[idx(cx, cy + dy)], domain)
          ) {
            continue;
          }
        }

        const tentative = gB[curr] + baseCost + penU + getCellCoastPenalty(nIdx, nx, ny);
        if (tentative < gB[nIdx]) {
          parentB[nIdx] = curr;
          gB[nIdx] = tentative;
          fB[nIdx] = tentative + Math.hypot(start[0] - nx, start[1] - ny);
          heapB.push(nIdx);
          if (gF[nIdx] < Infinity && tentative + gF[nIdx] < bestCost) {
            bestCost = tentative + gF[nIdx];
            meetIdx = nIdx;
          }
        }
      }
    }
  }

  if (meetIdx === -1) return [];

  const leftPts: Point[] = [];
  let c = meetIdx;
  while (c !== -1 && c !== sIdx) {
    const cx = c % map.cols;
    const cy = (c - cx) / map.cols;
    leftPts.push({ x: (cx + 0.5) * map.cellSize, y: (cy + 0.5) * map.cellSize });
    c = parentF[c];
  }
  leftPts.reverse();

  const rightPts: Point[] = [];
  let rb = parentB[meetIdx];
  while (rb !== -1) {
    const cx = rb % map.cols;
    const cy = (rb - cx) / map.cols;
    rightPts.push({ x: (cx + 0.5) * map.cellSize, y: (cy + 0.5) * map.cellSize });
    rb = parentB[rb];
  }

  const pts = leftPts.concat(rightPts);
  if (pts.length > 0) {
    pts[pts.length - 1] = finalTarget;
  } else {
    pts.push(finalTarget);
  }
  return smoothPath(map, from, pts, domain);
}
