import { geoProjection, GeoProjection } from 'd3-geo';

export const WAR_ROOM_BASE_W = 1376;
export const WAR_ROOM_BASE_H = 768;

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
const TPS_EPS2 = 0.025;
const TPS_LAMBDA = 0.004;

// Ground Control Points measured directly on World_map_war_room_background_1795d806_7f6c7b6f.jpg (1376x768)
// Format: [lonDeg, latDeg, pxX, pxY]
const WAR_ROOM_GCPS: ReadonlyArray<readonly [number, number, number, number]> = [
  // North America & Greenland
  [-168.1, 65.6, 58, 127],
  [-156.5, 71.3, 99, 102],
  [-141.0, 69.65, 152, 111],
  [-141.0, 60.3, 148, 148],
  [-163.0, 55.0, 67, 166],
  [-152.5, 57.5, 106, 159],
  [-128.4, 50.8, 188, 192],
  [-123.4, 48.4, 205, 204],
  [-124.4, 40.4, 200, 244],
  [-120.5, 34.45, 216, 274],
  [-109.9, 22.88, 260, 329],
  [-86.8, 21.5, 348, 342],
  [-79.55, 9.0, 375, 393],
  [-80.3, 25.2, 372, 326],
  [-89.1, 29.1, 340, 307],
  [-75.5, 35.25, 390, 276],
  [-70.0, 41.7, 408, 248],
  [-65.6, 43.4, 424, 239],
  [-53.1, 46.65, 468, 224],
  [-79.8, 51.3, 374, 200],
  [-64.6, 60.4, 422, 162],
  [-125.0, 72.0, 198, 102],
  [-70.0, 83.1, 394, 68],
  [-43.9, 59.8, 491, 166],
  [-70.0, 76.5, 408, 92],
  [-12.0, 81.4, 576, 84],
  // South America
  [-81.3, -4.7, 368, 456],
  [-71.6, 11.0, 404, 384],
  [-61.0, 10.5, 444, 385],
  [-50.0, 1.8, 486, 424],
  [-35.2, -5.5, 538, 456],
  [-42.0, -23.0, 516, 535],
  [-55.0, -35.0, 466, 594],
  [-63.6, -42.5, 434, 626],
  [-67.3, -55.98, 420, 674],
  [-59.5, -51.8, 450, 658],
  // Africa
  [-17.5, 14.7, 602, 380],
  [-10.8, 6.3, 626, 418],
  [-2.1, 4.75, 659, 426],
  [6.0, 4.3, 688, 427],
  [13.2, -8.8, 714, 483],
  [14.5, -22.95, 718, 537],
  [20.0, -34.8, 738, 577],
  [31.0, -29.9, 777, 556],
  [39.7, -4.05, 813, 456],
  [51.3, 11.8, 853, 385],
  [49.3, -12.0, 850, 486],
  [45.2, -25.6, 835, 544],
  [11.0, 37.1, 708, 274],
  [20.1, 32.1, 742, 294],
  [29.9, 31.2, 777, 300],
  // Europe & Middle East
  [-22.7, 63.8, 582, 156],
  [-10.4, 51.8, 629, 207],
  [-5.7, 50.07, 646, 216],
  [-3.1, 58.6, 656, 180],
  [-5.6, 36.0, 647, 278],
  [-9.3, 42.9, 632, 249],
  [10.6, 57.7, 706, 182],
  [25.8, 71.17, 762, 122],
  [12.4, 37.8, 714, 270],
  [22.5, 36.4, 750, 277],
  [29.0, 41.1, 773, 259],
  [34.0, 44.4, 792, 246],
  [32.3, 31.26, 785, 301],
  [34.3, 27.85, 792, 315],
  [43.4, 12.6, 824, 381],
  [48.5, 30.0, 844, 308],
  [56.3, 26.6, 872, 321],
  [59.8, 22.5, 885, 338],
  [48.0, 46.0, 842, 238],
  // Asia & Oceania
  [68.0, 77.0, 890, 104],
  [104.3, 77.7, 1042, 84],
  [179.0, 71.2, 1306, 96],
  [179.5, 66.5, 1327, 122],
  [69.0, 22.2, 918, 342],
  [77.55, 8.08, 948, 403],
  [80.5, 5.95, 958, 412],
  [90.5, 22.0, 996, 342],
  [96.2, 16.5, 1016, 364],
  [103.85, 1.3, 1043, 423],
  [105.2, 8.6, 1048, 396],
  [114.2, 22.2, 1083, 337],
  [120.85, 21.9, 1109, 338],
  [121.9, 31.4, 1114, 294],
  [129.0, 35.1, 1140, 276],
  [139.8, 35.6, 1179, 268],
  [141.9, 45.5, 1188, 224],
  [142.8, 54.3, 1192, 186],
  [156.7, 50.9, 1244, 197],
  [95.3, 5.55, 1013, 408],
  [114.5, -8.7, 1084, 466],
  [118.9, 1.0, 1100, 426],
  [121.0, 18.5, 1110, 354],
  [150.7, -10.5, 1220, 472],
  [122.9, -16.4, 1116, 496],
  [142.5, -10.7, 1190, 474],
  [153.6, -28.6, 1231, 541],
  [115.1, -34.4, 1088, 564],
  [146.8, -43.6, 1208, 612],
  [172.7, -34.4, 1300, 576],
  [166.5, -46.2, 1277, 628]
];

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, idx) => [...row, b[idx]]);
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let r = i + 1; r < n; r++) {
      if (Math.abs(M[r][i]) > Math.abs(M[maxRow][i])) maxRow = r;
    }
    [M[i], M[maxRow]] = [M[maxRow], M[i]];
    const div = M[i][i] || 1e-12;
    for (let c = i; c <= n; c++) M[i][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const factor = M[r][i];
      if (factor === 0) continue;
      for (let c = i; c <= n; c++) M[r][c] -= factor * M[i][c];
    }
  }
  return M.map((row) => row[n]);
}

function cubicBasis(u: number, v: number): number[] {
  return [1, u, v, u * u, u * v, v * v, u * u * u, u * u * v, u * v * v, v * v * v];
}

interface WarRoomModel {
  cx: Float64Array;
  cy: Float64Array;
  wx: Float64Array;
  wy: Float64Array;
  gcpU: Float64Array;
  gcpV: Float64Array;
  originX: number;
  originY: number;
  seedCols: number;
  seedRows: number;
  seedU: Float64Array;
  seedV: Float64Array;
}

let cachedModel: WarRoomModel | null = null;

function evalModelWithJacobian(
  m: Pick<WarRoomModel, 'cx' | 'cy' | 'wx' | 'wy' | 'gcpU' | 'gcpV'>,
  u: number,
  v: number,
  needJacobian: boolean
): { x: number; y: number; dxdu: number; dxdv: number; dydu: number; dydv: number } {
  const u2 = u * u;
  const v2 = v * v;
  const uv = u * v;
  const cx = m.cx;
  const cy = m.cy;
  const n = m.gcpU.length;

  let x =
    cx[0] + cx[1] * u + cx[2] * v + cx[3] * u2 + cx[4] * uv + cx[5] * v2 +
    cx[6] * u2 * u + cx[7] * u2 * v + cx[8] * u * v2 + cx[9] * v2 * v +
    m.wx[n] + m.wx[n + 1] * u + m.wx[n + 2] * v;

  let y =
    cy[0] + cy[1] * u + cy[2] * v + cy[3] * u2 + cy[4] * uv + cy[5] * v2 +
    cy[6] * u2 * u + cy[7] * u2 * v + cy[8] * u * v2 + cy[9] * v2 * v +
    m.wy[n] + m.wy[n + 1] * u + m.wy[n + 2] * v;

  let dxdu = 0;
  let dxdv = 0;
  let dydu = 0;
  let dydv = 0;
  if (needJacobian) {
    dxdu = cx[1] + 2 * cx[3] * u + cx[4] * v + 3 * cx[6] * u2 + 2 * cx[7] * uv + cx[8] * v2 + m.wx[n + 1];
    dxdv = cx[2] + cx[4] * u + 2 * cx[5] * v + cx[7] * u2 + 2 * cx[8] * uv + 3 * cx[9] * v2 + m.wx[n + 2];
    dydu = cy[1] + 2 * cy[3] * u + cy[4] * v + 3 * cy[6] * u2 + 2 * cy[7] * uv + cy[8] * v2 + m.wy[n + 1];
    dydv = cy[2] + cy[4] * u + 2 * cy[5] * v + cy[7] * u2 + 2 * cy[8] * uv + 3 * cy[9] * v2 + m.wy[n + 2];
  }

  for (let i = 0; i < n; i++) {
    const du = u - m.gcpU[i];
    const dv = v - m.gcpV[i];
    const r2 = du * du + dv * dv;
    const denom = r2 + TPS_EPS2;
    const lg = Math.log(denom);
    const k = r2 * lg;
    const wxi = m.wx[i];
    const wyi = m.wy[i];
    x += wxi * k;
    y += wyi * k;
    if (needJacobian) {
      const dFactor = 2 * (lg + r2 / denom);
      const dku = du * dFactor;
      const dkv = dv * dFactor;
      dxdu += wxi * dku;
      dxdv += wxi * dkv;
      dydu += wyi * dku;
      dydv += wyi * dkv;
    }
  }

  return { x, y, dxdu, dxdv, dydu, dydv };
}

function getWarRoomModel(): WarRoomModel {
  if (cachedModel) return cachedModel;

  const n = WAR_ROOM_GCPS.length;
  const gcpU = new Float64Array(n);
  const gcpV = new Float64Array(n);
  const mDim = 10;
  const XtX = Array.from({ length: mDim }, () => new Array<number>(mDim).fill(0));
  const Xtx = new Array<number>(mDim).fill(0);
  const Xty = new Array<number>(mDim).fill(0);

  for (let i = 0; i < n; i++) {
    const [lon, lat, px, py] = WAR_ROOM_GCPS[i];
    const u = lon / 180;
    const v = lat / 90;
    gcpU[i] = u;
    gcpV[i] = v;
    const b = cubicBasis(u, v);
    for (let r = 0; r < mDim; r++) {
      Xtx[r] += b[r] * px;
      Xty[r] += b[r] * py;
      for (let c = 0; c < mDim; c++) {
        XtX[r][c] += b[r] * b[c];
      }
    }
  }

  const cxArr = solveLinearSystem(XtX, Xtx);
  const cyArr = solveLinearSystem(XtX, Xty);
  const cx = Float64Array.from(cxArr);
  const cy = Float64Array.from(cyArr);

  const evalPoly = (coeffs: Float64Array, u: number, v: number) => {
    const b = cubicBasis(u, v);
    let s = 0;
    for (let i = 0; i < mDim; i++) s += b[i] * coeffs[i];
    return s;
  };

  const K = Array.from({ length: n + 3 }, () => new Array<number>(n + 3).fill(0));
  const rhsX = new Array<number>(n + 3).fill(0);
  const rhsY = new Array<number>(n + 3).fill(0);

  for (let i = 0; i < n; i++) {
    const u = gcpU[i];
    const v = gcpV[i];
    const [, , px, py] = WAR_ROOM_GCPS[i];
    rhsX[i] = px - evalPoly(cx, u, v);
    rhsY[i] = py - evalPoly(cy, u, v);
    for (let j = 0; j < n; j++) {
      const du = u - gcpU[j];
      const dv = v - gcpV[j];
      const r2 = du * du + dv * dv;
      K[i][j] = r2 * Math.log(r2 + TPS_EPS2) + (i === j ? TPS_LAMBDA : 0);
    }
    K[i][n] = 1;
    K[i][n + 1] = u;
    K[i][n + 2] = v;
    K[n][i] = 1;
    K[n + 1][i] = u;
    K[n + 2][i] = v;
  }

  const wx = Float64Array.from(solveLinearSystem(K, rhsX));
  const wy = Float64Array.from(solveLinearSystem(K, rhsY));

  const tempModel = { cx, cy, wx, wy, gcpU, gcpV };
  const origin = evalModelWithJacobian(tempModel, 0, 0, false);

  // Build coarse 29x19 pixel-to-(u, v) inverse seed lookup table for 2-iteration Newton-Raphson
  const seedCols = 29;
  const seedRows = 19;
  const seedU = new Float64Array(seedCols * seedRows);
  const seedV = new Float64Array(seedCols * seedRows);

  for (let row = 0; row < seedRows; row++) {
    const targetY = (row / (seedRows - 1)) * WAR_ROOM_BASE_H;
    for (let col = 0; col < seedCols; col++) {
      const targetX = (col / (seedCols - 1)) * WAR_ROOM_BASE_W;
      let u = (targetX - origin.x) / 685;
      let v = (origin.y - targetY) / 380;
      for (let it = 0; it < 10; it++) {
        const res = evalModelWithJacobian(tempModel, u, v, true);
        const fx = res.x - targetX;
        const fy = res.y - targetY;
        if (fx * fx + fy * fy < 1e-4) break;
        const det = res.dxdu * res.dydv - res.dxdv * res.dydu;
        if (Math.abs(det) < 1e-10) break;
        const du = (fx * res.dydv - fy * res.dxdv) / det;
        const dv = (res.dxdu * fy - res.dydu * fx) / det;
        u = Math.max(-1.08, Math.min(1.08, u - du));
        v = Math.max(-1.0, Math.min(1.0, v - dv));
      }
      seedU[row * seedCols + col] = u;
      seedV[row * seedCols + col] = v;
    }
  }

  cachedModel = {
    cx,
    cy,
    wx,
    wy,
    gcpU,
    gcpV,
    originX: origin.x,
    originY: origin.y,
    seedCols,
    seedRows,
    seedU,
    seedV
  };
  return cachedModel;
}

export function projectWarRoomBase(lonDeg: number, latDeg: number): [number, number] {
  const m = getWarRoomModel();
  const u = Math.max(-180, Math.min(180, lonDeg)) / 180;
  const v = Math.max(-86, Math.min(86, latDeg)) / 90;
  const res = evalModelWithJacobian(m, u, v, false);
  return [res.x, res.y];
}

export function invertWarRoomBase(pxX: number, pxY: number): [number, number] {
  const m = getWarRoomModel();
  const fxGrid = Math.max(0, Math.min(m.seedCols - 1.0001, (pxX / WAR_ROOM_BASE_W) * (m.seedCols - 1)));
  const fyGrid = Math.max(0, Math.min(m.seedRows - 1.0001, (pxY / WAR_ROOM_BASE_H) * (m.seedRows - 1)));
  const c0 = Math.floor(fxGrid);
  const r0 = Math.floor(fyGrid);
  const tx = fxGrid - c0;
  const ty = fyGrid - r0;
  const idx00 = r0 * m.seedCols + c0;
  const idx10 = idx00 + 1;
  const idx01 = idx00 + m.seedCols;
  const idx11 = idx01 + 1;

  let u =
    (1 - tx) * (1 - ty) * m.seedU[idx00] +
    tx * (1 - ty) * m.seedU[idx10] +
    (1 - tx) * ty * m.seedU[idx01] +
    tx * ty * m.seedU[idx11];
  let v =
    (1 - tx) * (1 - ty) * m.seedV[idx00] +
    tx * (1 - ty) * m.seedV[idx10] +
    (1 - tx) * ty * m.seedV[idx01] +
    tx * ty * m.seedV[idx11];

  for (let iter = 0; iter < 8; iter++) {
    const res = evalModelWithJacobian(m, u, v, true);
    const fx = res.x - pxX;
    const fy = res.y - pxY;
    if (fx * fx + fy * fy < 1e-12) break;
    const det = res.dxdu * res.dydv - res.dxdv * res.dydu;
    if (Math.abs(det) < 1e-10) break;
    const du = (fx * res.dydv - fy * res.dxdv) / det;
    const dv = (res.dxdu * fy - res.dydu * fx) / det;
    u = Math.max(-1.08, Math.min(1.08, u - du));
    v = Math.max(-1.0, Math.min(1.0, v - dv));
    if (du * du + dv * dv < 1e-14) break;
  }

  return [u * 180, v * 90];
}

/** إسقاط خريطة العالم المعايَر بدقة على لوحة غرفة العمليات (1920×1080 افتراضياً). */
export function createWorldProjection(width = 1920, height = 1080): GeoProjection {
  const m = getWarRoomModel();
  const sx = width / WAR_ROOM_BASE_W;
  const sy = height / WAR_ROOM_BASE_H;

  const raw = ((lambdaRad: number, phiRad: number): [number, number] => {
    const u = (lambdaRad * R2D) / 180;
    const v = Math.max(-86, Math.min(86, phiRad * R2D)) / 90;
    const res = evalModelWithJacobian(m, u, v, false);
    return [(res.x - m.originX) * sx, -(res.y - m.originY) * sy];
  }) as ((lambda: number, phi: number) => [number, number]) & {
    invert?: (x: number, y: number) => [number, number];
  };

  raw.invert = (rx: number, ry: number): [number, number] => {
    const pxX = rx / sx + m.originX;
    const pxY = -ry / sy + m.originY;
    const [lonDeg, latDeg] = invertWarRoomBase(pxX, pxY);
    return [lonDeg * D2R, latDeg * D2R];
  };

  return geoProjection(raw as any)
    .scale(1)
    .translate([m.originX * sx, m.originY * sy]);
}
