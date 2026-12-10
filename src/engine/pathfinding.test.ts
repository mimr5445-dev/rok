import test from 'node:test';
import assert from 'node:assert/strict';
import { EntityState, MapPack, NavCell } from '../core/types';
import { buildWorldMapPack, createWorldProjection } from '../maps/worldGeoEngine';
import { DT } from './engineTime';
import { isWorldPointWalkable, stepEntitiesMovement } from './engineMovement';
import { findNearestWalkable, findPath, hasLineOfSight } from './pathfinding';

function makeGridMap(cols: number, rows: number, cellSize: number, fill: NavCell = 0): MapPack {
  return {
    id: 'test_grid',
    title: 'Test Grid',
    kind: 'tactical',
    width: cols * cellSize,
    height: rows * cellSize,
    cellSize,
    cols,
    rows,
    navGrid: new Array<NavCell>(cols * rows).fill(fill),
    svgOrUrl: '<svg viewBox="0 0 100 100"/>',
    anchors: {},
    zones: {}
  };
}

test('findNearestWalkable selects minimum Euclidean distance rather than top-left scan order', () => {
  const map = makeGridMap(6, 6, 10, 1); // sea everywhere
  map.navGrid[1 * 6 + 1] = 0; // (1,1) -> center (15,15)
  map.navGrid[2 * 6 + 3] = 0; // (3,2) -> center (35,25)

  // Point at (28, 22) inside cell (2,2): distance to (35,25)=~7.6px vs (15,15)=~14.8px
  const picked = findNearestWalkable(map, 2, 2, 'land', 2, { x: 28, y: 22 });
  assert.deepEqual(picked, [3, 2]);
});

test('findPath smooths short 2-waypoint direct line-of-sight and never cuts diagonal corners', () => {
  const map = makeGridMap(8, 8, 10, 0);
  // 2x2 obstacle block in middle forcing corner routing
  map.navGrid[3 * 8 + 3] = 1;
  map.navGrid[3 * 8 + 4] = 1;
  map.navGrid[4 * 8 + 3] = 1;
  map.navGrid[4 * 8 + 4] = 1;

  // Open diagonal should smooth directly to 1 final waypoint
  const direct = findPath(map, { x: 5, y: 5 }, { x: 18, y: 12 }, 'land');
  assert.equal(direct.length, 1);
  assert.deepEqual(direct[0], { x: 18, y: 12 });

  // Around obstacle corner: every segment must pass LOS corner check
  const from = { x: 22, y: 22 };
  const to = { x: 58, y: 55 };
  const routed = findPath(map, from, to, 'land');
  assert.ok(routed.length >= 2, 'corner route needs intermediate bend');
  let prev = from;
  for (const wp of routed) {
    assert.ok(hasLineOfSight(map, prev, wp, 'land'), 'segment must maintain clean walkable line of sight');
    prev = wp;
  }
});

test('findPath component cache invalidates when navGrid is mutated in place', () => {
  const map = makeGridMap(6, 3, 10, 0);
  // Wall splitting left (cols 0..1) and right (cols 3..5)
  for (let y = 0; y < 3; y++) map.navGrid[y * 6 + 2] = 1;

  const blocked = findPath(map, { x: 5, y: 15 }, { x: 45, y: 15 }, 'land');
  assert.equal(blocked.length, 0);

  // Open bridge cell in middle in-place
  map.navGrid[1 * 6 + 2] = 0;
  const opened = findPath(map, { x: 5, y: 15 }, { x: 45, y: 15 }, 'land');
  assert.ok(opened.length > 0, 'in-place navGrid edit should immediately open path');
});

test('world map navGrid, strategic corridors, and country hitTest work accurately at high resolution', () => {
  const world = buildWorldMapPack();
  assert.equal(world.cellSize, 4);
  assert.equal(world.cols, 480);
  assert.equal(world.rows, 270);

  const proj = createWorldProjection(world.width, world.height);
  const ll = (lon: number, lat: number) => {
    const p = proj([lon, lat])!;
    return { x: p[0], y: p[1] };
  };

  // Verify hit testing on calibrated projection across continents
  assert.equal(world.hitTest!(ll(30.0, 26.5)), 'EGY');
  assert.equal(world.hitTest!(ll(45.0, 24.0)), 'SAU');
  assert.equal(world.hitTest!(ll(30.0, 15.0)), 'SDN');
  assert.equal(world.hitTest!(ll(138.0, 36.0)), 'JPN');
  assert.equal(world.hitTest!(ll(134.0, -25.0)), 'AUS');
  assert.equal(world.hitTest!(ll(-50.0, -12.0)), 'BRA');
  assert.equal(world.hitTest!(ll(2.5, 47.0)), 'FRA');

  // Maritime routes through straits and canals
  assert.ok(findPath(world, ll(18.0, 35.0), ll(38.5, 20.5), 'sea').length > 0, 'Med -> Red Sea via Suez');
  assert.ok(findPath(world, ll(18.0, 35.0), ll(52.0, 26.5), 'sea').length > 0, 'Med -> Persian Gulf via Hormuz');
  assert.ok(findPath(world, ll(-15.0, 35.0), ll(34.0, 43.0), 'sea').length > 0, 'Atlantic -> Black Sea via Gibraltar & Bosporus');
  assert.ok(findPath(world, ll(-65.0, 18.0), ll(-100.0, 10.0), 'sea').length > 0, 'Atlantic -> Pacific via Panama');

  // Cross-border land routes
  assert.ok(findPath(world, ll(30.0, 27.0), ll(45.0, 24.0), 'land').length > 0, 'Egypt -> Saudi Arabia land bridge');
  assert.ok(findPath(world, ll(2.5, 47.0), ll(105.0, 35.0), 'land').length > 0, 'France -> China Eurasia land');
  assert.ok(findPath(world, ll(-95.0, 38.0), ll(-74.0, 5.0), 'land').length > 0, 'USA -> Colombia Panama bridge');

  // Unreachable crossings must return [] fast
  const t0 = performance.now();
  assert.equal(findPath(world, ll(2.5, 47.0), ll(-95.0, 38.0), 'land').length, 0);
  assert.equal(findPath(world, ll(18.0, 35.0), ll(50.0, 41.0), 'sea').length, 0);
  const dt = performance.now() - t0;
  assert.ok(dt < 30, `Unreachable component queries took ${dt.toFixed(1)}ms, expected < 30ms`);
});

test('stepEntitiesMovement advances smoothly across borders and corners without waypoint snap teleports', () => {
  const world = buildWorldMapPack();
  const proj = createWorldProjection(world.width, world.height);
  const startPt = proj([30.0, 27.0])!; // Egypt
  const endPt = proj([45.0, 24.0])!; // Saudi Arabia (crosses Suez corridor)
  const from = { x: startPt[0], y: startPt[1] };
  const to = { x: endPt[0], y: endPt[1] };
  const path = findPath(world, from, to, 'land');
  assert.ok(path.length > 0);

  const unit: EntityState = {
    id: 'tank_test',
    actorId: 'tank',
    kind: 'vehicle',
    domain: 'land',
    faction: 'blue',
    x: from.x,
    y: from.y,
    prevX: from.x,
    prevY: from.y,
    angle: 0,
    prevAngle: 0,
    currentSpeed: 45,
    altitude: 0,
    prevAltitude: 0,
    bankAngle: 0,
    prevBankAngle: 0,
    path: [...path],
    speed: 45,
    turnRate: 5,
    scale: 28,
    scaleMul: 1,
    radius: 10,
    buildProgress: 1,
    prevBuildProgress: 1,
    buildRate: 1,
    isMoving: true,
    arrivedTick: null,
    builtTick: 0,
    homeX: from.x,
    homeY: from.y,
    pendingStrike: null
  };

  const entities = new Map<string, EntityState>([[unit.id, unit]]);
  const repathCooldownTick = new Map<string, number>();
  const maxAllowedStep = unit.speed * DT + 1e-6;
  let maxObservedStep = 0;

  for (let tick = 1; tick <= 600 && unit.path.length > 0; tick++) {
    stepEntitiesMovement({
      map: world,
      tick,
      entities,
      projectiles: [],
      repathCooldownTick,
      nextAutoId: (p) => `${p}_${tick}`,
      emitSound: () => {}
    });
    const step = Math.hypot(unit.x - unit.prevX, unit.y - unit.prevY);
    if (step > maxObservedStep) maxObservedStep = step;
    assert.ok(step <= maxAllowedStep, `Tick ${tick} step ${step.toFixed(3)} exceeded max tick distance ${maxAllowedStep.toFixed(3)}`);
    assert.ok(isWorldPointWalkable(world, unit.x, unit.y, 'land'), `Unit stepped onto unwalkable cell at tick ${tick}`);
  }

  assert.equal(unit.path.length, 0, 'Unit should reach Saudi Arabia smoothly within 600 ticks');
  assert.ok(Math.hypot(unit.x - to.x, unit.y - to.y) < 1e-3);
  assert.ok(maxObservedStep > 0);
});
