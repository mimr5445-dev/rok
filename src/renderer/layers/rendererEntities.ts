import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { frameRateIndependentEase } from '../../core/cameraTransform';
import { EntityState, Point } from '../../core/types';
import { StudioEngine, DT } from '../../engine/engine';
import {
  computeUnit3DCameraPitchDeg,
  computeUnit3DScreenHeadingRad,
  computeUnit3DSpriteScale
} from '../../renderer3d/unit3dPose';
import { UNIT_3D_TEX_SIZE, getSharedUnit3DStudio } from '../../renderer3d/unit3dStudio';
import {
  CalloutView,
  EntityView,
  FACTION_COLOR,
  Particle,
  SmokeParticle,
  WakeRipple,
  lerp,
  lerpAngle
} from './rendererUtils';
import {
  computeSmokePuffState,
  computeUnitEngineGlow,
  evaluateSlowUnitSmokeEmission,
  getScreenRightWorldVector,
  getScreenUpWorldVector,
  stepUnitEngineThrust
} from './visualFxMath';

export function drawCornerBrackets(
  g: Graphics,
  hw: number,
  hh: number,
  arm: number,
  color: number,
  width: number,
  alpha: number
): void {
  const a = Math.min(arm, hw * 0.65, hh * 0.65);
  g.moveTo(-hw, -hh + a).lineTo(-hw, -hh).lineTo(-hw + a, -hh)
    .moveTo(hw - a, -hh).lineTo(hw, -hh).lineTo(hw, -hh + a)
    .moveTo(hw, hh - a).lineTo(hw, hh).lineTo(hw - a, hh)
    .moveTo(-hw + a, hh).lineTo(-hw, hh).lineTo(-hw, hh - a)
    .stroke({ width, color, alpha });
}

export function createEntityView(ent: EntityState, actorTextures: Map<string, Texture>): EntityView {
  const container = new Container();
  const tex = actorTextures.get(ent.actorId) ?? Texture.EMPTY;
  const ratio = ent.scale / Math.max(1, tex.width, tex.height);
  const drawW = Math.max(ent.radius * 1.4, tex.width * ratio);
  const drawH = Math.max(ent.radius * 1.0, tex.height * ratio);

  const shadow = new Graphics()
    .ellipse(0, ent.kind === 'air' ? 8 : ent.scale * 0.16, drawW * 0.44, drawH * 0.34)
    .fill({ color: 0x000000, alpha: ent.kind === 'air' ? 0.38 : 0.32 });

  const isElongated = drawW > drawH * 1.35;
  const isSideView = false;
  const hw = Math.max(12, drawW * 0.52);
  const hh = Math.max(10, drawH * 0.54);
  const factionHalo = new Graphics();
  const ring = new Graphics();
  const fCol = FACTION_COLOR[ent.faction] ?? 0x94a3b8;
  drawCornerBrackets(factionHalo, hw, hh, 5.5, fCol, 1.5, 0.52);
  drawCornerBrackets(ring, hw + 4, hh + 4, 8, 0x22c55e, 2.2, 0.95);
  ring.visible = false;
  const buildArc = new Graphics();

  const sprite = new Sprite(tex);
  sprite.anchor.set(0.5);
  sprite.scale.set(ratio);

  container.addChild(shadow, factionHalo, ring, sprite, buildArc);
  return { container, sprite, baseSpriteScale: ratio, isElongated, isSideView, shadow, ring, factionHalo, buildArc };
}

function drawRotatedEllipse(
  g: Graphics,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angleRad: number
): void {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const pts: number[] = [];
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const t = (i / segs) * Math.PI * 2;
    const lx = Math.cos(t) * rx;
    const ly = Math.sin(t) * ry;
    pts.push(cx + lx * cos - ly * sin, cy + lx * sin + ly * cos);
  }
  g.poly(pts, true);
}

export interface EntitiesRenderInput {
  engine: StudioEngine;
  alpha: number;
  timeSec: number;
  safeDt: number;
  isPlaying: boolean;
  camZoom: number;
  userUnitScale: number;
  worldRotation: number;
  tiltCompY: number;
  camTiltDeg: number;
  hideUIHelpers: boolean;
  selectedEntityId: string | null;
  actorTextures: Map<string, Texture>;
  entityViews: Map<string, EntityView>;
  calloutViews: Map<string, CalloutView>;
  engineThrustMap: Map<string, number>;
  particles: Particle[];
  smokeParticles: SmokeParticle[];
  wakeRipples: WakeRipple[];
  entityLayer: Container;
  calloutLayer: Container;
  wakeGraphics: Graphics;
  engineGlowGraphics: Graphics;
  particleGraphics: Graphics;
  smokeGraphics: Graphics;
  worldToScreen: (pt: Point) => Point;
  lastEmittedSelPos: { id: string; x: number; y: number } | null;
  onSelectedScreenPos?: (pos: { id: string; x: number; y: number; offsetPx: number } | null) => void;
}

export function renderEntitiesAndCallouts(input: EntitiesRenderInput): {
  lastUnitFactor: number;
  lastEmittedSelPos: { id: string; x: number; y: number } | null;
  engineGlowsCount: number;
} {
  const {
    engine,
    alpha,
    timeSec,
    safeDt,
    isPlaying,
    camZoom,
    userUnitScale,
    worldRotation,
    tiltCompY,
    camTiltDeg,
    hideUIHelpers,
    selectedEntityId,
    actorTextures,
    entityViews,
    calloutViews,
    engineThrustMap,
    particles,
    smokeParticles,
    wakeRipples,
    entityLayer,
    calloutLayer,
    wakeGraphics,
    engineGlowGraphics,
    particleGraphics,
    smokeGraphics,
    worldToScreen,
    onSelectedScreenPos
  } = input;

  const studio3D = getSharedUnit3DStudio();
  studio3D.beginFrame();

  for (const [id, v] of entityViews) {
    if (!engine.entities.has(id)) {
      entityLayer.removeChild(v.container);
      v.container.destroy({ children: true });
      entityViews.delete(id);
    }
  }
  for (const id of engineThrustMap.keys()) {
    if (!engine.entities.has(id)) {
      engineThrustMap.delete(id);
    }
  }

  engineGlowGraphics.clear();
  let engineGlowsCount = 0;
  const upVecForEngine = getScreenUpWorldVector(worldRotation);

  const mapMul = engine.map.unitScaleMultiplier ?? 1;
  const zoomComp = Math.max(0.45, Math.min(1.25, 1 / Math.pow(camZoom, 0.4)));
  const lastUnitFactor = mapMul * userUnitScale * zoomComp;

  for (const ent of engine.entities.values()) {
    let view = entityViews.get(ent.id);
    if (!view) {
      view = createEntityView(ent, actorTextures);
      entityViews.set(ent.id, view);
      entityLayer.addChild(view.container);
    }

    const x = lerp(ent.prevX, ent.x, alpha);
    const y = lerp(ent.prevY, ent.y, alpha);
    const alt = lerp(ent.prevAltitude, ent.altitude, alpha);
    const smoothAng = lerpAngle(ent.prevAngle, ent.angle, alpha);

    const entScale = lastUnitFactor * (ent.scaleMul ?? 1);
    view.container.position.set(x, y);
    view.container.scale.set(entScale * (1 + alt * 0.28));

    const smoothBank = lerp(ent.prevBankAngle, ent.bankAngle, alpha);
    const has3D = studio3D.hasModel(ent.actorId);
    let animPhaseRad = 0;
    if (has3D) {
      if (ent.actorId === 'vulcan_drone') {
        animPhaseRad = timeSec * 24;
      } else if (ent.actorId === 'nimitz_carrier') {
        animPhaseRad = timeSec * 2.2;
      }
      const pitchRad = ent.actorId === 'vulcan_drone' ? (ent.diveProgress ?? 0) * 0.62 : 0;
      const recoilStep =
        ent.fireAnimTimer && ent.fireAnimTimer > 0
          ? Math.min(3, Math.ceil((ent.fireAnimTimer / 0.55) * 3))
          : 0;
      const tex3D = studio3D.getUnitTexture({
        actorId: ent.actorId,
        faction: ent.faction,
        screenHeadingRad: computeUnit3DScreenHeadingRad(smoothAng, worldRotation),
        cameraPitchDeg: computeUnit3DCameraPitchDeg(camTiltDeg, ent.kind),
        bankRad: ent.kind === 'air' ? smoothBank : 0,
        animPhaseRad,
        pitchRad,
        recoilStep
      });
      if (tex3D) {
        view.sprite.texture = tex3D;
        view.uses3D = true;
      }
    }

    if (ent.kind === 'air') {
      view.shadow.position.set(alt * 28, 8 + alt * 34);
      view.shadow.rotation = smoothAng;
      view.shadow.alpha = Math.max(0.22, 0.45 - alt * 0.16);
      view.shadow.scale.set(1 + alt * 0.14);
      view.factionHalo.rotation = smoothAng;
      view.ring.rotation = smoothAng;
    } else if (ent.kind === 'ship' || ent.kind === 'vehicle') {
      const side2D = !view.uses3D && view.isSideView;
      view.shadow.position.set(2, ent.scale * 0.16);
      view.shadow.rotation = side2D ? 0 : smoothAng;
      view.factionHalo.rotation = side2D ? 0 : smoothAng;
      view.ring.rotation = side2D ? 0 : smoothAng;
    }

    if (view.uses3D) {
      if (view.rotor) view.rotor.visible = false;
      const texW = view.sprite.texture !== Texture.EMPTY ? view.sprite.texture.width : UNIT_3D_TEX_SIZE;
      const sc = computeUnit3DSpriteScale(ent.scale, texW, tiltCompY, ent.kind);
      view.sprite.scale.set(sc.scaleX, sc.scaleY);
      view.sprite.rotation = -worldRotation;
      let screenLift = 0;
      if (ent.kind === 'air') {
        screenLift = alt * 14 * tiltCompY;
      } else if (ent.kind === 'person' && ent.isMoving) {
        screenLift = Math.abs(Math.sin(timeSec * 12)) * 2.2;
      } else if (ent.kind === 'vehicle' && ent.isMoving) {
        screenLift = Math.abs(Math.sin(timeSec * 16)) * 0.8;
      }
      view.sprite.position.set(
        -screenLift * Math.sin(worldRotation),
        -screenLift * Math.cos(worldRotation)
      );
    } else if (ent.kind === 'person') {
      const bob = ent.isMoving ? Math.abs(Math.sin(timeSec * 12)) * 3 : 0;
      view.sprite.y = -bob;
      view.sprite.rotation = -worldRotation + (ent.isMoving ? Math.sin(timeSec * 12) * 0.08 : 0);
    } else if (ent.kind === 'vehicle' && view.isSideView) {
      const bounce = ent.isMoving ? Math.abs(Math.sin(timeSec * 15)) * 1.1 : 0;
      const screenCos = Math.cos(smoothAng + worldRotation);
      const facingRight = screenCos > 0.18;
      view.sprite.y = -bounce;
      view.sprite.rotation = -worldRotation + (ent.isMoving ? Math.sin(timeSec * 10) * 0.025 : 0);
      view.sprite.scale.set(facingRight ? -view.baseSpriteScale : view.baseSpriteScale, view.baseSpriteScale);
    } else if (ent.kind === 'vehicle' || ent.kind === 'ship') {
      view.sprite.rotation = smoothAng;
    } else if (ent.kind === 'air') {
      view.sprite.rotation = smoothAng;
      const bankSquash = Math.max(0.76, 1 - Math.abs(smoothBank) * 0.28);
      view.sprite.scale.set(view.baseSpriteScale, view.baseSpriteScale * bankSquash);
      if (view.rotor) {
        view.rotor.visible = true;
        view.rotor.rotation = timeSec * (ent.isMoving || alt > 0.05 ? 24 : 7);
      }
    }

    const actualSpeed = Math.hypot(ent.x - ent.prevX, ent.y - ent.prevY) / DT || (ent.currentSpeed ?? 0);
    const prevThrust = engineThrustMap.get(ent.id) ?? 0;
    const thrustLevel = isPlaying
      ? stepUnitEngineThrust(prevThrust, ent.isMoving, actualSpeed, ent.speed, safeDt)
      : prevThrust;
    engineThrustMap.set(ent.id, thrustLevel);

    const glowProfile = computeUnitEngineGlow({
      actorId: ent.actorId,
      kind: ent.kind,
      domain: ent.domain,
      isMoving: ent.isMoving,
      thrustLevel,
      altitude: alt,
      angle: smoothAng,
      radius: ent.radius,
      entityScale: entScale,
      timeSec
    });
    if (glowProfile.visible) {
      engineGlowsCount++;
      const engineLift = view.uses3D && ent.kind === 'air' ? alt * 9.5 * tiltCompY * entScale : 0;
      const rearAngle = glowProfile.headingRad + Math.PI;
      const rCos = Math.cos(rearAngle);
      const rSin = Math.sin(rearAngle);
      const pCos = -rSin;
      const pSin = rCos;

      for (const em of glowProfile.emitters) {
        const ex = x + upVecForEngine.ux * engineLift + em.xOffset;
        const ey = y + upVecForEngine.uy * engineLift + em.yOffset;

        // 1. مخروط دفع خلفي يتمدد بانسيابية مع تصاعد قوة المحرك
        const tipX = ex + rCos * em.plumeLength;
        const tipY = ey + rSin * em.plumeLength;
        const baseBack = em.plumeLength * 0.12;
        const bx = ex - rCos * baseBack;
        const by = ey - rSin * baseBack;
        engineGlowGraphics
          .poly(
            [
              bx + pCos * em.plumeWidth,
              by + pSin * em.plumeWidth,
              tipX,
              tipY,
              bx - pCos * em.plumeWidth,
              by - pSin * em.plumeWidth
            ],
            true
          )
          .fill({ color: glowProfile.outerColor, alpha: glowProfile.midAlpha * 0.72 });

        const coreTipX = ex + rCos * (em.plumeLength * 0.62);
        const coreTipY = ey + rSin * (em.plumeLength * 0.62);
        const coreW = em.plumeWidth * 0.52;
        engineGlowGraphics
          .poly(
            [
              ex + pCos * coreW,
              ey + pSin * coreW,
              coreTipX,
              coreTipY,
              ex - pCos * coreW,
              ey - pSin * coreW
            ],
            true
          )
          .fill({ color: glowProfile.coreColor, alpha: glowProfile.coreAlpha * 0.85 });

        // 2. توهج متدرج ناعم أسفل فوهة المحرك والهيكل الخلفي
        drawRotatedEllipse(engineGlowGraphics, ex, ey, em.outerRx, em.outerRy, glowProfile.headingRad);
        engineGlowGraphics.fill({ color: glowProfile.outerColor, alpha: glowProfile.outerAlpha });

        drawRotatedEllipse(
          engineGlowGraphics,
          ex,
          ey,
          (em.outerRx + em.innerRx) * 0.52,
          (em.outerRy + em.innerRy) * 0.52,
          glowProfile.headingRad
        );
        engineGlowGraphics.fill({ color: glowProfile.midColor, alpha: glowProfile.midAlpha });

        drawRotatedEllipse(engineGlowGraphics, ex, ey, em.innerRx, em.innerRy, glowProfile.headingRad);
        engineGlowGraphics.fill({ color: glowProfile.coreColor, alpha: glowProfile.coreAlpha });
      }
    }

    if (isPlaying && ent.domain === 'sea') {
      if (ent.isMoving && Math.random() < frameRateIndependentEase(24, safeDt) && wakeRipples.length < 160) {
        wakeRipples.push({
          x: x - Math.cos(smoothAng) * (ent.radius * 0.72 * entScale),
          y: y - Math.sin(smoothAng) * (ent.radius * 0.72 * entScale),
          angle: smoothAng,
          width: Math.max(8, ent.radius * 0.55 * entScale),
          life: 1.5,
          maxLife: 1.5
        });
      }
    }

    if (isPlaying && ent.isMoving && Math.random() < frameRateIndependentEase(14, safeDt) && particles.length < 240) {
      if (ent.kind === 'air' && alt > 0.25) {
        particles.push({
          x: x - Math.cos(smoothAng) * (ent.radius * 0.85 * entScale),
          y: y - Math.sin(smoothAng) * (ent.radius * 0.85 * entScale),
          vx: (Math.random() - 0.5) * 6,
          vy: (Math.random() - 0.5) * 6,
          life: 0.75,
          maxLife: 0.75,
          radius: 2.5 * entScale,
          color: 0xe2e8f0
        });
      } else if (ent.domain !== 'air') {
        const isDesertVehicle = ent.kind === 'vehicle';
        particles.push({
          x: x - Math.cos(smoothAng) * (ent.radius * 0.72 * entScale),
          y: y - Math.sin(smoothAng) * (ent.radius * 0.72 * entScale),
          vx: (Math.random() - 0.5) * (isDesertVehicle ? 18 : 14) * entScale,
          vy: (Math.random() - 0.5) * (isDesertVehicle ? 18 : 14) * entScale,
          life: isDesertVehicle ? 0.8 : 0.65,
          maxLife: isDesertVehicle ? 0.8 : 0.65,
          radius: (ent.domain === 'sea' ? 4.2 : isDesertVehicle ? 4.0 : 3) * entScale,
          color: ent.domain === 'sea' ? 0xbae6fd : isDesertVehicle ? (Math.random() < 0.5 ? 0xd6b88a : 0xc2a974) : 0xd6d3d1
        });
      }
    }

    if (isPlaying && ent.isMoving && smokeParticles.length < 280) {
      const actualSpeed = Math.hypot(ent.x - ent.prevX, ent.y - ent.prevY) / DT || (ent.currentSpeed ?? 0);
      const smokeSample = evaluateSlowUnitSmokeEmission({
        kind: ent.kind,
        domain: ent.domain,
        actorId: ent.actorId,
        isMoving: ent.isMoving,
        actualSpeed,
        maxSpeed: ent.speed,
        altitude: alt,
        angle: smoothAng,
        radius: ent.radius,
        entityScale: entScale,
        worldRotation,
        randA: Math.random(),
        randB: Math.random(),
        randC: Math.random()
      });
      if (smokeSample.shouldEmit && Math.random() < frameRateIndependentEase(smokeSample.emissionRatePerSec, safeDt)) {
        const upVec = getScreenUpWorldVector(worldRotation);
        const funnelLift = ent.kind === 'ship' ? 4.5 * entScale : ent.kind === 'person' ? 2.5 * entScale : 1.5 * entScale;
        smokeParticles.push({
          x: x - Math.cos(smoothAng) * smokeSample.offsetDist + upVec.ux * funnelLift,
          y: y - Math.sin(smoothAng) * smokeSample.offsetDist + upVec.uy * funnelLift,
          vx: smokeSample.vx,
          vy: smokeSample.vy,
          riseSpeed: smokeSample.riseSpeed,
          swirlAmp: smokeSample.swirlAmp,
          swirlFreq: smokeSample.swirlFreq,
          phase: Math.random() * Math.PI * 2,
          life: smokeSample.life,
          maxLife: smokeSample.life,
          startRadius: smokeSample.startRadius,
          endRadius: smokeSample.endRadius,
          startAlpha: smokeSample.startAlpha,
          color: smokeSample.color,
          highlightColor: smokeSample.highlightColor
        });
      }
    }

    const buildProg = Math.max(0, Math.min(1, lerp(ent.prevBuildProgress, ent.buildProgress, alpha)));
    view.sprite.alpha = buildProg < 1 ? 0.35 + buildProg * 0.65 : 1;
    view.buildArc.clear();
    if (buildProg < 1) {
      view.buildArc
        .arc(0, 0, ent.radius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * buildProg)
        .stroke({ width: 3, color: 0x38bdf8 });
    }
    view.ring.visible = !hideUIHelpers && selectedEntityId === ent.id;
  }

  // رسم موجات البحر المتوسعة (Kelvin V-wakes + تموج خفيف حول السفن)
  wakeGraphics.clear();
  for (let i = wakeRipples.length - 1; i >= 0; i--) {
    const w = wakeRipples[i];
    if (isPlaying) w.life -= safeDt;
    if (w.life <= 0) {
      wakeRipples.splice(i, 1);
      continue;
    }
    const p = 1 - w.life / w.maxLife;
    const spread = w.width * (0.6 + p * 1.9);
    const back = 12 * p;
    const cos = Math.cos(w.angle);
    const sin = Math.sin(w.angle);
    const perpX = -sin;
    const perpY = cos;
    const tipX = w.x - cos * back;
    const tipY = w.y - sin * back;
    const tailBack = back + 16 * (0.4 + p);
    const leftX = w.x - cos * tailBack + perpX * spread;
    const leftY = w.y - sin * tailBack + perpY * spread;
    const rightX = w.x - cos * tailBack - perpX * spread;
    const rightY = w.y - sin * tailBack - perpY * spread;
    const alphaW = (1 - p) * 0.55;
    wakeGraphics
      .moveTo(leftX, leftY)
      .lineTo(tipX, tipY)
      .lineTo(rightX, rightY)
      .stroke({ width: 2.2 * (1 - p * 0.4), color: 0xe0f2fe, alpha: alphaW });
  }
  for (const ent of engine.entities.values()) {
    if (ent.domain !== 'sea') continue;
    const sx = lerp(ent.prevX, ent.x, alpha);
    const sy = lerp(ent.prevY, ent.y, alpha);
    const wavePhase = (timeSec * 0.9 + (ent.x + ent.y) * 0.01) % 1;
    const rWave = ent.radius * (0.95 + wavePhase * 0.55) * lastUnitFactor * (ent.scaleMul ?? 1);
    wakeGraphics
      .circle(sx, sy, rWave)
      .stroke({ width: 1.5, color: 0x7dd3fc, alpha: (1 - wavePhase) * 0.35 });
  }

  // تحديث ورسم الجزيئات
  particleGraphics.clear();
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    if (isPlaying) {
      pt.x += pt.vx * safeDt;
      pt.y += pt.vy * safeDt;
      pt.life -= safeDt;
    }
    if (pt.life <= 0) {
      particles.splice(i, 1);
    } else {
      const ratio = pt.life / pt.maxLife;
      particleGraphics
        .circle(pt.x, pt.y, pt.radius * ratio)
        .fill({ color: pt.color, alpha: ratio * 0.55 });
    }
  }

  // تحديث ورسم الدخان المتصاعد للوحدات بطيئة الحركة
  smokeGraphics.clear();
  const upVec = getScreenUpWorldVector(worldRotation);
  const rightVec = getScreenRightWorldVector(worldRotation);
  for (let i = smokeParticles.length - 1; i >= 0; i--) {
    const sp = smokeParticles[i];
    if (isPlaying) {
      const drag = Math.exp(-1.35 * safeDt);
      sp.vx *= drag;
      sp.vy *= drag;
      const swirl = Math.sin(timeSec * sp.swirlFreq + sp.phase) * sp.swirlAmp;
      sp.x += (sp.vx + upVec.ux * sp.riseSpeed + rightVec.rx * swirl) * safeDt;
      sp.y += (sp.vy + upVec.uy * sp.riseSpeed + rightVec.ry * swirl) * safeDt;
      sp.life -= safeDt;
    }
    if (sp.life <= 0) {
      smokeParticles.splice(i, 1);
      continue;
    }
    const puff = computeSmokePuffState(sp.life, sp.maxLife, sp.startRadius, sp.endRadius, sp.startAlpha);
    if (puff.alpha <= 0.008 || puff.radius <= 0.25) continue;
    smokeGraphics
      .ellipse(sp.x, sp.y, puff.radius * 1.35, puff.radius * 1.05)
      .fill({ color: sp.color, alpha: puff.alpha * 0.42 })
      .ellipse(sp.x, sp.y, puff.radius, puff.radius * 0.86)
      .fill({ color: sp.color, alpha: puff.alpha * 0.85 })
      .ellipse(
        sp.x + upVec.ux * puff.radius * 0.18,
        sp.y + upVec.uy * puff.radius * 0.18,
        puff.radius * 0.62,
        puff.radius * 0.52
      )
      .fill({ color: sp.highlightColor, alpha: puff.alpha * 0.44 });
  }

  // تحديث البطاقات العائمة (Callouts)
  for (const [id, cv] of calloutViews) {
    if (!engine.callouts.has(id)) {
      calloutLayer.removeChild(cv.container);
      cv.container.destroy({ children: true });
      calloutViews.delete(id);
    }
  }
  const calloutScale = Math.max(0.42, Math.min(1.15, 1 / Math.pow(Math.max(0.25, camZoom), 0.78)));
  for (const c of engine.callouts.values()) {
    const targetEnt = engine.entities.get(c.target);
    const targetAnchor = engine.map.anchors[c.target];
    const tx = targetEnt ? lerp(targetEnt.prevX, targetEnt.x, alpha) : targetAnchor?.x;
    const entOffset = Math.max(10, 26 * lastUnitFactor * (targetEnt?.scaleMul ?? 1)) + 14 * calloutScale;
    const ty = targetEnt
      ? lerp(targetEnt.prevY, targetEnt.y, alpha) - entOffset
      : targetAnchor
        ? targetAnchor.y - 28 * calloutScale
        : undefined;
    if (tx === undefined || ty === undefined) continue;

    let cv = calloutViews.get(c.id);
    if (!cv) {
      const container = new Container();
      const bg = new Graphics();
      const label = new Text({
        text: c.text,
        style: {
          fontFamily: 'IBM Plex Sans Arabic, system-ui, sans-serif',
          fontSize: 12,
          fontWeight: '600',
          fill: 0xf8fafc
        }
      });
      label.anchor.set(0.5);
      container.addChild(bg, label);
      calloutLayer.addChild(container);
      cv = { container, bg, label, lastText: '', lastColor: '' };
      calloutViews.set(c.id, cv);
    }
    if (cv.lastText !== c.text || cv.lastColor !== c.color) {
      cv.label.text = c.text;
      cv.lastText = c.text;
      cv.lastColor = c.color;
      const w = cv.label.width + 20;
      const h = 26;
      cv.bg
        .clear()
        .roundRect(-w / 2, -h / 2, w, h, 6)
        .fill({ color: 0x0f172a, alpha: 0.94 })
        .stroke({ width: 1.5, color: c.color });
    }
    cv.container.position.set(tx, ty);
    cv.container.rotation = -worldRotation;
    cv.container.scale.set(calloutScale, calloutScale * tiltCompY);
  }

  let nextSelPos = input.lastEmittedSelPos;
  if (onSelectedScreenPos) {
    const selEnt = selectedEntityId && !hideUIHelpers ? engine.entities.get(selectedEntityId) : undefined;
    if (selEnt) {
      const ex = lerp(selEnt.prevX, selEnt.x, alpha);
      const ey = lerp(selEnt.prevY, selEnt.y, alpha);
      const sp = worldToScreen({ x: ex, y: ey });
      const offsetPx = Math.max(20, selEnt.radius * lastUnitFactor * (selEnt.scaleMul ?? 1) * camZoom);
      if (
        !nextSelPos ||
        nextSelPos.id !== selEnt.id ||
        Math.abs(nextSelPos.x - sp.x) >= 1.5 ||
        Math.abs(nextSelPos.y - sp.y) >= 1.5
      ) {
        nextSelPos = { id: selEnt.id, x: sp.x, y: sp.y };
        onSelectedScreenPos({ id: selEnt.id, x: sp.x, y: sp.y, offsetPx });
      }
    } else if (nextSelPos !== null) {
      nextSelPos = null;
      onSelectedScreenPos(null);
    }
  }

  return { lastUnitFactor, lastEmittedSelPos: nextSelPos, engineGlowsCount };
}
