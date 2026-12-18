import test from 'node:test';
import assert from 'node:assert/strict';
import { EntityState } from '../core/types';
import {
  applyEasing,
  applyTeamColorToRgba,
  computeEngineChecksum,
  computePathBarrierFrames,
  computeSpatialGridMetrics,
  formatChecksumHex
} from './equations';
import { CommandBus } from './commandBus';
import { SpatialGrid } from './spatialGrid';
import {
  compileLogicBoolean,
  countLogicAstNodes,
  evaluateLogicBooleanFast,
  evaluateLogicBooleanTrace,
  LOGIC_BOOLEAN_PRESETS
} from './logicBooleanAst';
import { buildLabGridPreset, compareGridAlgorithms, solveUnidirectionalGridAStar } from './bidirectionalAStar';
import { StudioEngine } from '../engine/engine';
import { ActorPack, MapPack, NavCell, ScenarioFile } from '../core/types';
import { GameStateMachine, isAutostartEnabled, mapLifecycleToBodyState } from './gameStateMachine';

function makeTestHarness(): {
  map: MapPack;
  actors: Record<string, ActorPack>;
  scenario: ScenarioFile;
} {
  const map: MapPack = {
    id: 'test_arena',
    title: 'Test Arena',
    kind: 'tactical',
    width: 320,
    height: 320,
    cellSize: 16,
    cols: 20,
    rows: 20,
    navGrid: new Array<NavCell>(400).fill(0),
    svgOrUrl: '<svg viewBox="0 0 320 320"/>',
    anchors: {
      a1: { x: 40, y: 40 },
      a2: { x: 240, y: 200 }
    },
    zones: {}
  };
  const actors: Record<string, ActorPack> = {
    tank: {
      id: 'tank',
      label: 'Tank',
      domain: 'land',
      kind: 'vehicle',
      speed: 40,
      turnRate: 5,
      scale: 24,
      radius: 10,
      svg: '<svg/>'
    }
  };
  const scenario: ScenarioFile = {
    meta: { title: 'Deterministic Check', map: 'test_arena' },
    timeline: [
      { at: '0s', spawn: [{ id: 't1', actor: 'tank', at: 'a1', faction: 'blue' }] },
      { at: '0.5s', move: { entity: 't1', to: 'a2' } }
    ]
  };
  return { map, actors, scenario };
}

test('StudioEngine 14-step pipeline stays deterministic across identical engines at Checksum-300', () => {
  const h1 = makeTestHarness();
  const h2 = makeTestHarness();
  const engA = new StudioEngine(h1.map, h1.actors, h1.scenario);
  const engB = new StudioEngine(h2.map, h2.actors, h2.scenario);

  // Attach a compiled LogicBoolean autoTrigger to t1 in both engines
  const tA = engA.entities.get('t1')!;
  const tB = engB.entities.get('t1')!;
  tA.autoTriggerExpr = 'if self.hp <= 100 and memory.ammo >= 1';
  tB.autoTriggerExpr = 'if self.hp <= 100 and memory.ammo >= 1';

  for (let i = 0; i < 300; i++) {
    engA.step();
    engB.step();
  }

  const snapA = engA.getTelemetrySnapshot();
  const snapB = engB.getTelemetrySnapshot();
  assert.equal(snapA.tick, 300);
  assert.equal(snapA.checksumTick, 300);
  assert.equal(snapA.checksumHex, snapB.checksumHex);
  assert.ok(snapA.spatialGridOccupiedCells >= 1);
  assert.equal(snapA.autoTriggerEvaluations, 300);
  assert.equal(snapA.autoTriggerHits, 300);
});

function makeEntity(id: string, x: number, y: number, radius = 12): EntityState {
  return {
    id,
    actorId: 'tank',
    kind: 'vehicle',
    domain: 'land',
    faction: 'blue',
    x,
    y,
    prevX: x,
    prevY: y,
    angle: 0,
    prevAngle: 0,
    currentSpeed: 0,
    altitude: 0,
    prevAltitude: 0,
    bankAngle: 0,
    prevBankAngle: 0,
    path: [],
    speed: 40,
    turnRate: 3,
    scale: 1,
    scaleMul: 1,
    radius,
    buildProgress: 1,
    prevBuildProgress: 1,
    buildRate: 1,
    isMoving: false,
    arrivedTick: null,
    builtTick: null,
    homeX: x,
    homeY: y,
    pendingStrike: null,
    hp: 100,
    maxHp: 100
  };
}

test('equations: easing curves respect boundary and monotonicity invariants', () => {
  for (const mode of ['linear', 'easeIn', 'easeOut', 'easeInOut'] as const) {
    assert.equal(applyEasing(0, mode), 0);
    assert.equal(applyEasing(1, mode), 1);
    assert.ok(applyEasing(0.25, mode) < applyEasing(0.75, mode));
  }
  assert.ok(applyEasing(0.5, 'easeOut') > 0.5);
  assert.ok(applyEasing(0.5, 'easeIn') < 0.5);
});

test('equations: FNV-1a checksum is deterministic and sensitive to 0.01px state deltas', () => {
  const e1 = makeEntity('u1', 100, 200);
  const e2 = makeEntity('u1', 100, 200);
  const h1 = computeEngineChecksum(300, [e1], []);
  const h2 = computeEngineChecksum(300, [e2], []);
  assert.equal(h1, h2);
  assert.match(formatChecksumHex(h1), /^0x[0-9A-F]{8}$/);

  e2.x = 100.05;
  const h3 = computeEngineChecksum(300, [e2], []);
  assert.notEqual(h1, h3);
});

test('equations: pureGreenTeamColor replaces green mask pixels while preserving neutral hull', () => {
  // Pixel 0: pure green mask (0, 255, 0, 255), Pixel 1: neutral grey hull (80, 80, 80, 255)
  const buf = new Uint8ClampedArray([0, 255, 0, 255, 80, 80, 80, 255]);
  applyTeamColorToRgba(buf, '#ef4444', 'pureGreenTeamColor');
  assert.equal(buf[0], 239);
  assert.equal(buf[1], 68);
  assert.equal(buf[2], 68);
  // Neutral hull untouched
  assert.equal(buf[4], 80);
  assert.equal(buf[5], 80);
  assert.equal(buf[6], 80);
});

test('CommandBus schedules commands deterministically at T+Q and enforces lockstep barrier', () => {
  const bus = new CommandBus(8);
  const cmd = bus.dispatch({ type: 'remove', entityId: 'u1' }, 10);
  assert.equal(cmd.issuedTick, 10);
  assert.equal(cmd.execTick, 18);

  assert.equal(bus.drainDueCommands(17).length, 0);
  const due = bus.drainDueCommands(18);
  assert.equal(due.length, 1);
  assert.equal(due[0].seq, cmd.seq);

  bus.stalled = true;
  bus.nextBlockingFrame = 25;
  assert.equal(bus.canAdvance(24), true);
  assert.equal(bus.canAdvance(25), false);
});

test('SpatialGrid rebuilds cleanly and returns exact radius matches faster than O(N^2)', () => {
  const grid = new SpatialGrid(1000, 1000, 50);
  const a = makeEntity('a', 120, 120, 10);
  const b = makeEntity('b', 145, 130, 10);
  const c = makeEntity('c', 780, 640, 10);
  grid.rebuild([a, b, c]);

  const nearA = grid.queryRadius(120, 120, 40, 0.6);
  const ids = nearA.map((e) => e.id);
  assert.ok(ids.includes('a'));
  assert.ok(ids.includes('b'));
  assert.ok(!ids.includes('c'));

  const metrics = computeSpatialGridMetrics(28, 18, 4, 400);
  assert.ok(metrics.speedup > 2);
  assert.ok(computePathBarrierFrames(400, 80, 4) >= 0);
});

test('LogicBoolean AST compiles once and evaluates expressions, @memory, and errors cleanly', () => {
  const ast = compileLogicBoolean(LOGIC_BOOLEAN_PRESETS.retreat.expr);
  const scopeTrue = {
    selfHp: 250,
    selfMaxHp: 1000,
    selfEnergy: 25,
    selfIsMoving: false,
    memory: { ammo: 0, level: 2 }
  };
  assert.equal(evaluateLogicBooleanFast(ast, scopeTrue), true);
  assert.equal(evaluateLogicBooleanFast(ast, { ...scopeTrue, selfIsMoving: true }), false);

  const trace = evaluateLogicBooleanTrace(compileLogicBoolean(LOGIC_BOOLEAN_PRESETS.reload.expr), scopeTrue);
  assert.equal(trace.value, true);
  assert.ok(countLogicAstNodes(trace) >= 5);

  assert.throws(() => compileLogicBoolean('if self.hp < (10'), /قوس/);
});

test('Bidirectional A* matches shortest path length while exploring fewer nodes than Standard A*', () => {
  const choke = buildLabGridPreset('chokepoint');
  const chokeBi = compareGridAlgorithms(choke.grid, choke.start, choke.goal, 'bidirectional');
  const chokeUni = solveUnidirectionalGridAStar(choke.grid, choke.start, choke.goal);
  assert.ok(chokeBi.active.path.length > 0);
  assert.equal(chokeBi.active.path.length, chokeUni.path.length);
  assert.ok(chokeBi.active.meetingKey !== null);

  const islands = buildLabGridPreset('islands');
  const islandsCmp = compareGridAlgorithms(islands.grid, islands.start, islands.goal, 'bidirectional');
  const islandsUni = solveUnidirectionalGridAStar(islands.grid, islands.start, islands.goal);
  assert.equal(islandsCmp.active.path.length, islandsUni.path.length);
  assert.ok(islandsCmp.bidirectionalExplored < islandsCmp.unidirectionalExplored);

  const blocked = buildLabGridPreset('blocked');
  const blockedRes = compareGridAlgorithms(blocked.grid, blocked.start, blocked.goal, 'bidirectional');
  assert.equal(blockedRes.active.path.length, 0);
});

test('GameStateMachine manages lifecycle transitions and ?autostart=1 accurately', () => {
  assert.equal(isAutostartEnabled('?autostart=1'), true);
  assert.equal(isAutostartEnabled('?mode=demo'), false);

  const gsm = new GameStateMachine('TITLE_MENU');
  assert.equal(mapLifecycleToBodyState(gsm.current), 'title');
  gsm.startGame();
  assert.equal(gsm.bodyState, 'playing');
  gsm.togglePause();
  assert.equal(gsm.bodyState, 'paused');
  gsm.finishRun({
    outcome: 'summary',
    simTimeSec: 12.5,
    tick: 375,
    entityCount: 4,
    executedSteps: 3,
    totalSteps: 3,
    checksumHex: '0x1234ABCD'
  });
  assert.equal(gsm.bodyState, 'gameover');
  assert.equal(gsm.summarySnapshot?.tick, 375);
  gsm.returnToTitle();
  assert.equal(gsm.bodyState, 'title');
});

test('Checksum ordering does not depend on the host locale (lockstep peers must agree)', () => {
  const a = makeEntity('Zeta', 10, 10);
  const b = makeEntity('alpha', 20, 20);
  const c = makeEntity('Beta', 30, 30);
  const baseline = computeEngineChecksum(42, [a, b, c], []);

  const original = String.prototype.localeCompare;
  // Adversarial locale: reverses the natural order. Must not influence the checksum.
  String.prototype.localeCompare = function (this: string, other: string) {
    return other < this ? -1 : other > this ? 1 : 0;
  } as typeof String.prototype.localeCompare;
  try {
    assert.equal(computeEngineChecksum(42, [c, a, b], []), baseline);
  } finally {
    String.prototype.localeCompare = original;
  }
});

test('Telemetry reads never move the lockstep frontier; only updateFrontier does', () => {
  const bus = new CommandBus(4);
  assert.equal(bus.nextBlockingFrame, 4);
  bus.getSnapshot(100);
  bus.canAdvance(100);
  assert.equal(bus.nextBlockingFrame, 4, 'read-only calls must not mutate the gate');

  bus.updateFrontier(10);
  assert.equal(bus.nextBlockingFrame, 14);

  bus.stalled = true;
  bus.updateFrontier(50);
  assert.equal(bus.nextBlockingFrame, 14, 'frontier is frozen while stalled');
  assert.equal(bus.canAdvance(13), true);
  assert.equal(bus.canAdvance(14), false);
});

test('CommandBus history stays bounded and keeps the most recent commands', () => {
  const bus = new CommandBus(0);
  for (let i = 0; i < 1000; i++) {
    bus.dispatch({ type: 'remove', entityId: `e${i}` }, i);
    bus.drainDueCommands(i);
  }
  const history = bus.getHistory();
  assert.equal(history.length, 200);
  assert.equal(history[history.length - 1].seq, 1000);
  assert.equal(bus.getSnapshot(1000).totalExecuted, 1000);
});

test('StudioEngine ignores malformed timeline steps and keeps running', () => {
  const h = makeTestHarness();
  h.scenario.timeline.push(
    { at: 'not-a-time', caption: { text: 'never' } } as never,
    { after: 'nodot', caption: { text: 'never2' } } as never
  );
  const eng = new StudioEngine(h.map, h.actors, h.scenario);
  const captionsSeen = new Set<string>();
  for (let i = 0; i < 120; i++) {
    eng.step();
    if (eng.caption) captionsSeen.add(eng.caption);
  }
  assert.ok(!captionsSeen.has('never'));
  assert.ok(!captionsSeen.has('never2'));
  assert.equal(eng.entities.has('t1'), true);
  assert.equal(eng.tick, 120);
});
