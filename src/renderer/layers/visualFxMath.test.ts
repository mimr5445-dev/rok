import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SLOW_SMOKE_SPEED_THRESHOLD,
  computeExplosionGroundGlow,
  computeExplosionShockwave,
  computeGroundLightProfile,
  computeSmokePuffState,
  computeStrikeFlashVisuals,
  computeUnitEngineGlow,
  createStrikeFlashEffect,
  evaluateSlowUnitSmokeEmission,
  getScreenUpWorldVector,
  stepUnitEngineThrust
} from './visualFxMath';

test('getScreenUpWorldVector tracks camera bearing rotation accurately', () => {
  const up0 = getScreenUpWorldVector(0);
  assert.ok(Math.abs(up0.ux) < 1e-6);
  assert.ok(Math.abs(up0.uy - -1) < 1e-6);

  const up90 = getScreenUpWorldVector(Math.PI / 2);
  assert.ok(Math.abs(up90.ux - -1) < 1e-6);
  assert.ok(Math.abs(up90.uy) < 1e-6);
});

test('evaluateSlowUnitSmokeEmission emits rising smoke for slow moving units and skips stationary or fast cruising units', () => {
  const slowShip = evaluateSlowUnitSmokeEmission({
    kind: 'ship',
    domain: 'sea',
    actorId: 'nimitz_carrier',
    isMoving: true,
    actualSpeed: 52,
    maxSpeed: 52,
    altitude: 0,
    angle: 0,
    radius: 34,
    entityScale: 1,
    worldRotation: 0,
    randA: 0.3,
    randB: 0.5,
    randC: 0.4
  });
  assert.equal(slowShip.shouldEmit, true);
  assert.ok(slowShip.riseSpeed > 10);
  assert.ok(slowShip.endRadius > slowShip.startRadius);
  assert.ok(slowShip.vy < 0, 'Smoke should have initial upward velocity when bearing=0');

  const slowPerson = evaluateSlowUnitSmokeEmission({
    kind: 'person',
    domain: 'land',
    actorId: 'yemeni_combatant',
    isMoving: true,
    actualSpeed: 64,
    maxSpeed: 64,
    altitude: 0,
    angle: 0.4,
    radius: 10,
    entityScale: 1,
    worldRotation: 0,
    randA: 0.4,
    randB: 0.6,
    randC: 0.5
  });
  assert.equal(slowPerson.shouldEmit, true);
  assert.ok(slowPerson.emissionRatePerSec > 0);

  const stationary = evaluateSlowUnitSmokeEmission({
    kind: 'ship',
    domain: 'sea',
    actorId: 'nimitz_carrier',
    isMoving: false,
    actualSpeed: 0,
    maxSpeed: 52,
    altitude: 0,
    angle: 0,
    radius: 34,
    entityScale: 1,
    worldRotation: 0,
    randA: 0.5,
    randB: 0.5,
    randC: 0.5
  });
  assert.equal(stationary.shouldEmit, false);

  const fastCruising = evaluateSlowUnitSmokeEmission({
    kind: 'vehicle',
    domain: 'land',
    actorId: 'technical_pickup',
    isMoving: true,
    actualSpeed: SLOW_SMOKE_SPEED_THRESHOLD + 6,
    maxSpeed: 98,
    altitude: 0,
    angle: 0,
    radius: 18,
    entityScale: 1,
    worldRotation: 0,
    randA: 0.5,
    randB: 0.5,
    randC: 0.5
  });
  assert.equal(fastCruising.shouldEmit, false);
});

test('computeSmokePuffState expands monotonically and fades smoothly in then out', () => {
  const birth = computeSmokePuffState(1.0, 1.0, 4, 12, 0.5);
  const early = computeSmokePuffState(0.84, 1.0, 4, 12, 0.5);
  const late = computeSmokePuffState(0.2, 1.0, 4, 12, 0.5);
  const end = computeSmokePuffState(0, 1.0, 4, 12, 0.5);

  assert.equal(birth.alpha, 0);
  assert.ok(early.alpha > late.alpha);
  assert.equal(end.alpha, 0);
  assert.ok(birth.radius < early.radius && early.radius < late.radius && late.radius <= end.radius);
});

test('computeGroundLightProfile produces realistic altitude-attenuated ground light beneath missiles and hides delayed ones', () => {
  const delayed = computeGroundLightProfile(
    {
      mode: 'missile',
      actorId: 'missile',
      startX: 100,
      startY: 100,
      targetX: 500,
      targetY: 200,
      x: 100,
      y: 100,
      prevX: 100,
      prevY: 100,
      altitude: 0,
      prevAltitude: 0,
      delaySec: 0.4
    },
    1.2
  );
  assert.equal(delayed.visible, false);

  const lowAlt = computeGroundLightProfile(
    {
      mode: 'missile',
      actorId: 'missile',
      startX: 100,
      startY: 100,
      targetX: 500,
      targetY: 200,
      x: 160,
      y: 115,
      prevX: 155,
      prevY: 114,
      altitude: 0.2,
      prevAltitude: 0.18
    },
    1.2
  );
  const highAlt = computeGroundLightProfile(
    {
      mode: 'missile',
      actorId: 'missile',
      startX: 100,
      startY: 100,
      targetX: 500,
      targetY: 200,
      x: 300,
      y: 150,
      prevX: 295,
      prevY: 149,
      altitude: 1.5,
      prevAltitude: 1.48
    },
    1.2
  );

  assert.equal(lowAlt.visible, true);
  assert.equal(highAlt.visible, true);
  assert.ok(lowAlt.layers.length >= 3);
  assert.ok(highAlt.layers[0].rx > lowAlt.layers[0].rx, 'Higher altitude casts wider light cone on ground');
  assert.ok(highAlt.layers[0].alpha < lowAlt.layers[0].alpha, 'Higher altitude attenuates intensity on ground');
  assert.ok(lowAlt.beamAlpha > highAlt.beamAlpha);
});

test('computeExplosionGroundGlow computes domain-specific colors and scorch ring on land', () => {
  const landGlow = computeExplosionGroundGlow({ kind: 'missile', surface: 'land' }, 50, 0.2);
  assert.equal(landGlow.visible, true);
  assert.ok(landGlow.innerAlpha > 0.1);
  assert.ok(landGlow.scorchAlpha > 0);
  assert.equal(landGlow.outerColor, 0xea580c);

  const waterGlow = computeExplosionGroundGlow({ kind: 'torpedo', surface: 'water' }, 50, 0.2);
  assert.equal(waterGlow.visible, true);
  assert.equal(waterGlow.scorchAlpha, 0);
  assert.equal(waterGlow.outerColor, 0x0284c7);
});

test('createStrikeFlashEffect and computeStrikeFlashVisuals escalate on lock and decay cleanly', () => {
  const normalFlash = createStrikeFlashEffect({
    id: 'sf_1',
    x: 400,
    y: 300,
    attackerX: 120,
    attackerY: 250,
    radius: 56,
    accentColor: '#38bdf8',
    lockPhase: 'locking'
  });
  const lockedFlash = createStrikeFlashEffect({
    id: 'sf_2',
    x: 400,
    y: 300,
    attackerX: 120,
    attackerY: 250,
    radius: 56,
    accentColor: '#38bdf8',
    lockPhase: 'locked'
  });

  assert.equal(normalFlash.color, 0x38bdf8);
  assert.equal(lockedFlash.color, 0xff1e42);

  const vStart = computeStrikeFlashVisuals(lockedFlash);
  lockedFlash.ageSec = lockedFlash.durationSec * 0.65;
  const vMid = computeStrikeFlashVisuals(lockedFlash);

  assert.ok(vMid.ring1Radius > vStart.ring1Radius);
  assert.ok(vMid.flashAlpha < vStart.flashAlpha);
  assert.ok(vStart.coreRadius > computeStrikeFlashVisuals(normalFlash).coreRadius);
});

test('computeExplosionShockwave expands rapidly, fades early, and skips rifle bullets', () => {
  const bullet = computeExplosionShockwave({ kind: 'bullet', surface: 'land', explosionProfileId: 'ak762_impact' }, 20, 0.1);
  assert.equal(bullet.visible, false);

  const start = computeExplosionShockwave({ kind: 'missile', surface: 'land' }, 50, 0.05);
  const mid = computeExplosionShockwave({ kind: 'missile', surface: 'land' }, 50, 0.3);
  const late = computeExplosionShockwave({ kind: 'missile', surface: 'land' }, 50, 0.8);

  assert.equal(start.visible, true);
  assert.equal(mid.visible, true);
  assert.equal(late.visible, false, 'Shockwave completes rapid expansion and dissipates before explosion end');
  assert.ok(mid.leadRadius > start.leadRadius * 1.5, 'Shockwave expands rapidly outward');
  assert.ok(mid.leadRadius > mid.secondaryRadius, 'Primary pressure wave leads secondary wave');
  assert.ok(start.leadAlpha > mid.leadAlpha);

  const water = computeExplosionShockwave({ kind: 'torpedo', surface: 'water' }, 48, 0.15);
  assert.equal(water.visible, true);
  assert.equal(water.secondaryColor, 0x38bdf8);
});

test('stepUnitEngineThrust and computeUnitEngineGlow spool thrust smoothly and skip non-motorized units', () => {
  let thrust = 0;
  for (let i = 0; i < 6; i++) {
    thrust = stepUnitEngineThrust(thrust, true, 120, 140, 1 / 30);
  }
  const midThrust = thrust;
  for (let i = 0; i < 30; i++) {
    thrust = stepUnitEngineThrust(thrust, true, 140, 140, 1 / 30);
  }
  assert.ok(midThrust > 0.1 && midThrust < thrust, 'Thrust spools up smoothly during movement');
  assert.ok(thrust > 0.85);

  const airIdle = computeUnitEngineGlow({
    actorId: 'vulcan_drone',
    kind: 'air',
    domain: 'air',
    isMoving: false,
    thrustLevel: 0,
    altitude: 0,
    angle: 0,
    radius: 26,
    entityScale: 1,
    timeSec: 1.0
  });
  assert.equal(airIdle.visible, false);

  const airStart = computeUnitEngineGlow({
    actorId: 'vulcan_drone',
    kind: 'air',
    domain: 'air',
    isMoving: true,
    thrustLevel: midThrust,
    altitude: 0.4,
    angle: 0.2,
    radius: 26,
    entityScale: 1,
    timeSec: 1.0
  });
  const airCruise = computeUnitEngineGlow({
    actorId: 'vulcan_drone',
    kind: 'air',
    domain: 'air',
    isMoving: true,
    thrustLevel: thrust,
    altitude: 0.4,
    angle: 0.2,
    radius: 26,
    entityScale: 1,
    timeSec: 1.0
  });
  assert.equal(airCruise.visible, true);
  assert.equal(airCruise.emitters.length, 1);
  assert.ok(airCruise.emitters[0].plumeLength > airStart.emitters[0].plumeLength);
  assert.ok(airCruise.outerAlpha > airStart.outerAlpha);

  const carrier = computeUnitEngineGlow({
    actorId: 'nimitz_carrier',
    kind: 'ship',
    domain: 'sea',
    isMoving: true,
    thrustLevel: 0.8,
    altitude: 0,
    angle: 0,
    radius: 34,
    entityScale: 1,
    timeSec: 1.0
  });
  assert.equal(carrier.visible, true);
  assert.equal(carrier.emitters.length, 2, 'Carrier renders twin stern prop glows');
  assert.equal(carrier.midColor, 0x38bdf8);

  const infantry = computeUnitEngineGlow({
    actorId: 'yemeni_combatant',
    kind: 'person',
    domain: 'land',
    isMoving: true,
    thrustLevel: 0.9,
    altitude: 0,
    angle: 0,
    radius: 10,
    entityScale: 1,
    timeSec: 1.0
  });
  assert.equal(infantry.visible, false);
});
