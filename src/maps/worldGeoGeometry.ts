import { geoArea, geoPath, GeoPermissibleObjects, GeoProjection } from 'd3-geo';
import { NavCell, Point } from '../core/types';

export function slugifyGeoId(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'region'
  );
}

function clipPolygonEdge(
  poly: Point[],
  inside: (p: Point) => boolean,
  intersect: (a: Point, b: Point) => Point
): Point[] {
  if (poly.length === 0) return [];
  const out: Point[] = [];
  let prev = poly[poly.length - 1];
  let prevIn = inside(prev);
  for (const curr of poly) {
    const currIn = inside(curr);
    if (currIn) {
      if (!prevIn) out.push(intersect(prev, curr));
      out.push(curr);
    } else if (prevIn) {
      out.push(intersect(prev, curr));
    }
    prev = curr;
    prevIn = currIn;
  }
  return out;
}

function clipPolygonToBounds(poly: Point[], minX: number, minY: number, maxX: number, maxY: number): Point[] {
  let out = clipPolygonEdge(
    poly,
    (p) => p.x >= minX,
    (a, b) => {
      const t = (minX - a.x) / (b.x - a.x || 1e-9);
      return { x: minX, y: a.y + t * (b.y - a.y) };
    }
  );
  out = clipPolygonEdge(
    out,
    (p) => p.x <= maxX,
    (a, b) => {
      const t = (maxX - a.x) / (b.x - a.x || 1e-9);
      return { x: maxX, y: a.y + t * (b.y - a.y) };
    }
  );
  out = clipPolygonEdge(
    out,
    (p) => p.y >= minY,
    (a, b) => {
      const t = (minY - a.y) / (b.y - a.y || 1e-9);
      return { x: a.x + t * (b.x - a.x), y: minY };
    }
  );
  out = clipPolygonEdge(
    out,
    (p) => p.y <= maxY,
    (a, b) => {
      const t = (maxY - a.y) / (b.y - a.y || 1e-9);
      return { x: a.x + t * (b.x - a.x), y: maxY };
    }
  );
  return out;
}

export function extractProjectedPolygons(
  geometry: GeoJSON.Geometry | GeoPermissibleObjects,
  projection: GeoProjection,
  mapWidth: number,
  mapHeight = Math.round((mapWidth * 9) / 16)
): Point[][] {
  const rawRings: Point[][] = [];
  let current: Point[] = [];
  const jumpLimit = Math.max(120, mapWidth * 0.45);

  const collector = {
    beginPath: () => {},
    moveTo: (x: number, y: number) => {
      if (current.length >= 3) rawRings.push(current);
      current = Number.isFinite(x) && Number.isFinite(y) ? [{ x, y }] : [];
    },
    lineTo: (x: number, y: number) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const last = current[current.length - 1];
      if (last && Math.abs(x - last.x) > jumpLimit) {
        if (current.length >= 3) rawRings.push(current);
        current = [{ x, y }];
        return;
      }
      if (!last || Math.hypot(x - last.x, y - last.y) > 0.35) {
        current.push({ x, y });
      }
    },
    closePath: () => {
      if (current.length >= 3) rawRings.push(current);
      current = [];
    }
  };

  geoPath(projection, collector as unknown as CanvasRenderingContext2D)(geometry as GeoPermissibleObjects);
  if (current.length >= 3) rawRings.push(current);

  const result: Point[][] = [];
  for (const ring of rawRings) {
    const clipped = clipPolygonToBounds(ring, 0, 0, mapWidth, mapHeight);
    if (clipped.length >= 3) result.push(clipped);
  }
  return result;
}

function pointInRing(px: number, py: number, ring: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x;
    const yi = ring[i].y;
    const xj = ring[j].x;
    const yj = ring[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function createHitTester(
  features: GeoJSON.Feature[],
  regionIds: string[],
  projection: GeoProjection,
  mapWidth: number,
  mapHeight: number
): (pt: Point) => string | null {
  if (typeof document === 'undefined') {
    const indexed = features.map((f, idx) => {
      const polygons = f.geometry ? extractProjectedPolygons(f.geometry, projection, mapWidth, mapHeight) : [];
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const poly of polygons) {
        for (const p of poly) {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        }
      }
      return { id: regionIds[idx], polygons, minX, minY, maxX, maxY };
    });

    return (pt: Point) => {
      if (pt.x < 0 || pt.y < 0 || pt.x > mapWidth || pt.y > mapHeight) return null;
      for (let i = indexed.length - 1; i >= 0; i--) {
        const item = indexed[i];
        if (pt.x < item.minX || pt.x > item.maxX || pt.y < item.minY || pt.y > item.maxY) continue;
        let parity = 0;
        for (const poly of item.polygons) {
          if (pointInRing(pt.x, pt.y, poly)) parity ^= 1;
        }
        if (parity === 1) return item.id ?? null;
      }
      return null;
    };
  }

  const hw = Math.floor(mapWidth);
  const hh = Math.floor(mapHeight);
  const hitCanvas = document.createElement('canvas');
  hitCanvas.width = hw;
  hitCanvas.height = hh;
  const ctx = hitCanvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;

  const pathGen = geoPath(projection, ctx);
  features.forEach((f, idx) => {
    const colorNum = idx + 1;
    const r = (colorNum >> 16) & 255;
    const g = (colorNum >> 8) & 255;
    const b = colorNum & 255;
    ctx.beginPath();
    pathGen(f);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fill();
  });

  return (pt: Point) => {
    const x = Math.floor(pt.x);
    const y = Math.floor(pt.y);
    if (x < 0 || y < 0 || x >= hw || y >= hh) return null;
    const d = ctx.getImageData(x, y, 1, 1).data;
    if (d[3] < 128) return null;
    const idx = (d[0] << 16) | (d[1] << 8) | d[2];
    return idx > 0 ? regionIds[idx - 1] ?? null : null;
  };
}

function rasterizePolygonsScanline(
  polygons: Point[][],
  cols: number,
  rows: number,
  cellSize: number
): NavCell[] {
  const polyBoxes = polygons
    .filter((p) => p.length >= 3)
    .map((poly) => {
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of poly) {
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      return { poly, minY, maxY };
    });

  // 2x2 subpixel supersampling per cell (>= 2 of 4 inside => land)
  const subCols = cols * 2;
  const subRows = rows * 2;
  const subLand = new Uint8Array(subCols * subRows);
  const subStep = cellSize * 0.5;
  const crossings: number[] = [];

  for (let sy = 0; sy < subRows; sy++) {
    const py = (sy + 0.5) * subStep;
    crossings.length = 0;
    for (let b = 0; b < polyBoxes.length; b++) {
      const box = polyBoxes[b];
      if (py < box.minY || py > box.maxY) continue;
      const ring = box.poly;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const y1 = ring[j].y;
        const y2 = ring[i].y;
        if ((y1 <= py && y2 > py) || (y2 <= py && y1 > py)) {
          const x = ring[j].x + ((py - y1) * (ring[i].x - ring[j].x)) / (y2 - y1);
          crossings.push(x);
        }
      }
    }
    if (crossings.length < 2) continue;
    crossings.sort((a, b) => a - b);
    const rowOff = sy * subCols;
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const sxStart = Math.max(0, Math.ceil(crossings[k] / subStep - 0.5));
      const sxEnd = Math.min(subCols - 1, Math.floor(crossings[k + 1] / subStep - 0.5));
      for (let sx = sxStart; sx <= sxEnd; sx++) {
        subLand[rowOff + sx] = 1;
      }
    }
  }

  const navGrid: NavCell[] = new Array(cols * rows).fill(1);
  for (let y = 0; y < rows; y++) {
    const sy0 = y * 2 * subCols;
    const sy1 = (y * 2 + 1) * subCols;
    for (let x = 0; x < cols; x++) {
      const sx = x * 2;
      const hits = subLand[sy0 + sx] + subLand[sy0 + sx + 1] + subLand[sy1 + sx] + subLand[sy1 + sx + 1];
      if (hits >= 2) navGrid[y * cols + x] = 0;
    }
  }
  return navGrid;
}

export function rasterizeLandNavGrid(
  landGeo: GeoPermissibleObjects,
  projection: GeoProjection,
  width: number,
  height: number,
  cellSize: number
): { cols: number; rows: number; navGrid: NavCell[] } {
  const cols = Math.floor(width / cellSize);
  const rows = Math.floor(height / cellSize);

  if (typeof document === 'undefined') {
    const polygons = extractProjectedPolygons(landGeo, projection, width, height);
    const navGrid = rasterizePolygonsScanline(polygons, cols, rows, cellSize);
    return { cols, rows, navGrid };
  }

  // 2x supersampling canvas for exact 50% land coverage without coastal bleed
  const ssCols = cols * 2;
  const ssRows = rows * 2;
  const navCanvas = document.createElement('canvas');
  navCanvas.width = ssCols;
  navCanvas.height = ssRows;
  const ctx = navCanvas.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, ssCols, ssRows);

  ctx.save();
  ctx.scale(ssCols / width, ssRows / height);
  const pathGen = geoPath(projection, ctx);
  ctx.beginPath();
  pathGen(landGeo);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  const pixels = ctx.getImageData(0, 0, ssCols, ssRows).data;
  const navGrid: NavCell[] = new Array(cols * rows).fill(1); // 1 = sea
  for (let y = 0; y < rows; y++) {
    const r0 = y * 2 * ssCols;
    const r1 = (y * 2 + 1) * ssCols;
    for (let x = 0; x < cols; x++) {
      const sx = x * 2;
      const avg =
        (pixels[(r0 + sx) * 4] +
          pixels[(r0 + sx + 1) * 4] +
          pixels[(r1 + sx) * 4] +
          pixels[(r1 + sx + 1) * 4]) *
        0.25;
      if (avg > 127) navGrid[y * cols + x] = 0; // 0 = land
    }
  }
  return { cols, rows, navGrid };
}

export function carveNavCorridor(
  navGrid: NavCell[],
  cols: number,
  rows: number,
  projection: GeoProjection,
  cellSize: number,
  waypoints: Array<[number, number]>,
  radiusCells: number,
  cellValue: NavCell
): void {
  const stamp = (gx: number, gy: number) => {
    for (let dy = -radiusCells; dy <= radiusCells; dy++) {
      for (let dx = -radiusCells; dx <= radiusCells; dx++) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) {
          navGrid[ny * cols + nx] = cellValue;
        }
      }
    }
  };

  let prevGx: number | null = null;
  let prevGy: number | null = null;
  const stampConnected = (gx: number, gy: number) => {
    if (prevGx !== null && prevGy !== null && gx !== prevGx && gy !== prevGy) {
      stamp(gx, prevGy);
    }
    stamp(gx, gy);
    prevGx = gx;
    prevGy = gy;
  };

  for (let i = 0; i < waypoints.length; i++) {
    const p1 = projection(waypoints[i]);
    if (!p1) continue;
    const x1 = p1[0] / cellSize;
    const y1 = p1[1] / cellSize;
    stampConnected(Math.floor(x1), Math.floor(y1));
    if (i + 1 < waypoints.length) {
      const p2 = projection(waypoints[i + 1]);
      if (!p2) continue;
      const x2 = p2[0] / cellSize;
      const y2 = p2[1] / cellSize;
      const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        stampConnected(Math.floor(x1 + (x2 - x1) * t), Math.floor(y1 + (y2 - y1) * t));
      }
    }
  }
}

function rewindPolygonRings(rings: number[][][]): number[][][] {
  return rings.map((ring, idx) => {
    const area = geoArea({ type: 'Polygon', coordinates: [ring] });
    const isOuter = idx === 0;
    const needsReverse = isOuter ? area > 2 * Math.PI : area < 2 * Math.PI;
    return needsReverse ? [...ring].reverse() : ring;
  });
}

export function rewindGeoJsonForD3(fc: GeoJSON.FeatureCollection): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: fc.features.map((f) => {
      if (!f.geometry) return f;
      if (f.geometry.type === 'Polygon') {
        return {
          ...f,
          geometry: { ...f.geometry, coordinates: rewindPolygonRings(f.geometry.coordinates) }
        };
      }
      if (f.geometry.type === 'MultiPolygon') {
        return {
          ...f,
          geometry: {
            ...f.geometry,
            coordinates: f.geometry.coordinates.map((poly) => rewindPolygonRings(poly))
          }
        };
      }
      return f;
    })
  };
}
