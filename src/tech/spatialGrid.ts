import { EntityState } from '../core/types';

export interface SpatialGridStats {
  cols: number;
  rows: number;
  cellSize: number;
  entityCount: number;
  occupiedCells: number;
  maxBucketSize: number;
}

/**
 * Reusable-bucket SpatialGrid rebuilt in Step 11 of the fixed-tick loop.
 * Avoids per-tick array allocation churn and turns O(N^2) proximity checks into local cell lookups.
 */
export class SpatialGrid {
  public readonly cols: number;
  public readonly rows: number;
  public readonly cellSize: number;
  private buckets: EntityState[][];
  private activeCells: number[] = [];
  private resultScratch: EntityState[] = [];
  private entityCount = 0;
  private maxBucketSize = 0;

  constructor(worldWidth: number, worldHeight: number, cellSize = 64) {
    this.cellSize = Math.max(8, cellSize);
    this.cols = Math.max(1, Math.ceil(worldWidth / this.cellSize));
    this.rows = Math.max(1, Math.ceil(worldHeight / this.cellSize));
    const total = this.cols * this.rows;
    this.buckets = new Array<EntityState[]>(total);
    for (let i = 0; i < total; i++) {
      this.buckets[i] = [];
    }
  }

  clear(): void {
    for (let i = 0; i < this.activeCells.length; i++) {
      this.buckets[this.activeCells[i]].length = 0;
    }
    this.activeCells.length = 0;
    this.entityCount = 0;
    this.maxBucketSize = 0;
  }

  private cellIndex(x: number, y: number): number {
    const gx = Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.cellSize)));
    const gy = Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.cellSize)));
    return gy * this.cols + gx;
  }

  insert(entity: EntityState): void {
    const idx = this.cellIndex(entity.x, entity.y);
    const bucket = this.buckets[idx];
    if (bucket.length === 0) {
      this.activeCells.push(idx);
    }
    bucket.push(entity);
    this.entityCount++;
    if (bucket.length > this.maxBucketSize) {
      this.maxBucketSize = bucket.length;
    }
  }

  rebuild(entities: Iterable<EntityState>): void {
    this.clear();
    for (const ent of entities) {
      this.insert(ent);
    }
  }

  /**
   * Queries entities within `radius` (+ optional entity radius padding) of `(x, y)`.
   */
  queryRadius(x: number, y: number, radius: number, padByEntityRadius = 0): EntityState[] {
    this.resultScratch.length = 0;
    const expand = Math.max(0, radius) + (padByEntityRadius > 0 ? 48 * padByEntityRadius : 0);
    const minGx = Math.max(0, Math.floor((x - expand) / this.cellSize));
    const maxGx = Math.min(this.cols - 1, Math.floor((x + expand) / this.cellSize));
    const minGy = Math.max(0, Math.floor((y - expand) / this.cellSize));
    const maxGy = Math.min(this.rows - 1, Math.floor((y + expand) / this.cellSize));

    for (let gy = minGy; gy <= maxGy; gy++) {
      const rowOffset = gy * this.cols;
      for (let gx = minGx; gx <= maxGx; gx++) {
        const bucket = this.buckets[rowOffset + gx];
        for (let i = 0; i < bucket.length; i++) {
          const ent = bucket[i];
          const reach = radius + ent.radius * padByEntityRadius;
          if (Math.hypot(ent.x - x, ent.y - y) <= reach) {
            this.resultScratch.push(ent);
          }
        }
      }
    }
    return this.resultScratch;
  }

  getStats(): SpatialGridStats {
    return {
      cols: this.cols,
      rows: this.rows,
      cellSize: this.cellSize,
      entityCount: this.entityCount,
      occupiedCells: this.activeCells.length,
      maxBucketSize: this.maxBucketSize
    };
  }
}
