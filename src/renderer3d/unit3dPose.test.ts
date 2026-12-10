import test from 'node:test';
import assert from 'node:assert/strict';
import { STUDIO_ACTORS } from '../packs/studioUnits';
import { DEMO_ACTORS } from '../packs/demoPacks';
import { SUPPORTED_3D_ACTOR_IDS, buildUnit3DModel } from './unit3dModels';
import { createPaletteForFaction, disposeObject3D } from './unit3dPalette';
import * as THREE from 'three';
import {
  computeUnit3DCameraPitchDeg,
  computeUnit3DScreenHeadingRad,
  computeUnit3DSpriteScale,
  decodeQuantizedPose,
  quantizeUnit3DRenderKey
} from './unit3dPose';
import {
  applyMaterialFinishToMaterials,
  buildProceduralBoulderInstancedMesh,
  buildProceduralRadarOutpostTower,
  createOceanWaveMaterial
} from './scene3dProceduralAssets';
import {
  STUDIO_3D_SCENES,
  applyExplodeFactorToUnit,
  buildStudio3DWorld
} from './scene3dWorlds';

test('3D model registry covers 100% of STUDIO_ACTORS and DEMO_ACTORS with composite multi-part meshes', () => {
  const palette = createPaletteForFaction('blue');
  try {
    for (const id of Object.keys(STUDIO_ACTORS)) {
      assert.ok(SUPPORTED_3D_ACTOR_IDS.has(id), `STUDIO_ACTORS.${id} must have a 3D model`);
      const grp = buildUnit3DModel(id, palette);
      assert.ok(grp, `buildUnit3DModel(${id}) must return a THREE.Group`);
      let meshCount = 0;
      grp.traverse((child) => {
        if ((child as { isMesh?: boolean }).isMesh) meshCount++;
      });
      assert.ok(meshCount >= 4, `3D unit ${id} should have composite geometry (>= 4 meshes), got ${meshCount}`);
      disposeObject3D(grp);
    }

    assert.deepEqual(
      Array.from(SUPPORTED_3D_ACTOR_IDS).sort(),
      [
        'cram_phalanx',
        'het_dozer',
        'himars_mlrs',
        'hmmwv_humvee',
        'nimitz_carrier',
        'oshkosh_jltv',
        'patriot_sam',
        'technical_pickup',
        'vulcan_drone',
        'yemeni_combatant'
      ]
    );
    for (const id of Object.keys(DEMO_ACTORS)) {
      assert.ok(SUPPORTED_3D_ACTOR_IDS.has(id), `DEMO_ACTORS.${id} must have a 3D model`);
      const grp = buildUnit3DModel(id, palette);
      assert.ok(grp, `buildUnit3DModel(${id}) must return a THREE.Group`);
      disposeObject3D(grp);
    }
  } finally {
    for (const mat of Object.values(palette)) {
      mat.dispose();
    }
  }
});

test('computeUnit3DCameraPitchDeg shows clear 3/4 3D elevation at tilt=0 and lowers smoothly toward horizon at tilt=52', () => {
  const vFlat = computeUnit3DCameraPitchDeg(0, 'vehicle');
  const vTilted = computeUnit3DCameraPitchDeg(52, 'vehicle');
  assert.ok(vFlat >= 38 && vFlat <= 48, `flat map should still show 3/4 3D pitch, got ${vFlat}`);
  assert.ok(vTilted >= 12 && vTilted <= 20, `max tilt should show dramatic low 3D pitch, got ${vTilted}`);
  assert.ok(vFlat > vTilted);

  assert.equal(computeUnit3DCameraPitchDeg(-10, 'air'), computeUnit3DCameraPitchDeg(0, 'air'));
  assert.equal(computeUnit3DCameraPitchDeg(90, 'building'), computeUnit3DCameraPitchDeg(52, 'building'));
});

test('quantizeUnit3DRenderKey and decodeQuantizedPose wrap yaw cleanly and clamp bank, pitch, and recoil', () => {
  const heading = computeUnit3DScreenHeadingRad(Math.PI * 0.5, Math.PI * 1.5);
  assert.ok(Math.abs(heading) < 1e-9 || Math.abs(heading - Math.PI * 2) < 1e-9);

  const keyA = quantizeUnit3DRenderKey({
    actorId: 'technical_pickup',
    faction: 'blue',
    screenHeadingRad: 0.005,
    cameraPitchDeg: 42,
    bankRad: 0,
    animPhaseRad: 0
  });
  const keyB = quantizeUnit3DRenderKey({
    actorId: 'technical_pickup',
    faction: 'blue',
    screenHeadingRad: Math.PI * 2 - 0.005,
    cameraPitchDeg: 42,
    bankRad: 0,
    animPhaseRad: 0
  });
  assert.equal(keyA, keyB, 'nearly identical wrapped angles around 0/2π should share cache key');
  assert.equal(keyA.includes('|pt'), false, 'zero pitch must omit pitch suffix from cache key');
  assert.equal(keyA.includes('|r'), false, 'zero recoil must omit recoil suffix from cache key');

  const decoded = decodeQuantizedPose({
    actorId: 'vulcan_drone',
    faction: 'red',
    screenHeadingRad: Math.PI / 2,
    cameraPitchDeg: 28,
    bankRad: 1.5,
    animPhaseRad: 0,
    pitchRad: -2.0,
    recoilStep: 9
  });
  assert.ok(Math.abs((decoded.yawRad * 180) / Math.PI - 90) <= 2);
  assert.ok((decoded.bankRad * 180) / Math.PI <= 42, 'extreme bank angles should clamp safely');
  assert.ok((decoded.pitchRad * 180) / Math.PI >= -60 && (decoded.pitchRad * 180) / Math.PI < -45, 'pitchRad should clamp to -60° dive');
  assert.equal(decoded.recoilStep, 3, 'recoilStep should clamp to max step 3');
});

test('computeUnit3DSpriteScale compensates for 2.5D stage Y compression without squashing 3D proportions', () => {
  const s = computeUnit3DSpriteScale(56, 192, 1.6, 'air');
  assert.ok(s.scaleX > 0.3 && s.scaleX < 0.6);
  assert.ok(Math.abs(s.scaleY - s.scaleX * 1.6) < 1e-9);
});

test('procedural PBR outpost tower, instanced rocks, ocean wave shader, and finish presets initialize cleanly', () => {
  const tower = buildProceduralRadarOutpostTower(0x38bdf8);
  assert.ok(tower.group.children.length >= 6);
  assert.ok(tower.dishPivot.position.y > 2.5);
  disposeObject3D(tower.group);

  const boulders = buildProceduralBoulderInstancedMesh(6, [
    { x: 1, y: 0, z: 2, scale: 1, rotY: 0 },
    { x: -2, y: 0.2, z: 3, scale: 1.3, rotY: 1.1 },
    { x: 3, y: 0, z: -1, scale: 0.9, rotY: 2.2 },
    { x: -4, y: 0.5, z: -2, scale: 1.1, rotY: 0.6 },
    { x: 0, y: 0, z: 5, scale: 0.8, rotY: 1.9 },
    { x: 2, y: 0.1, z: -4, scale: 1.2, rotY: 2.7 }
  ]);
  assert.equal(boulders.count, 6);
  assert.ok(boulders.boundingSphere && boulders.boundingSphere.radius > 0);
  boulders.geometry.dispose();
  (boulders.material as THREE.Material).dispose();

  const ocean = createOceanWaveMaterial(false);
  assert.equal(typeof ocean.uniforms.uTime.value, 'number');
  ocean.material.dispose();

  const palette = createPaletteForFaction('blue');
  try {
    const baseHex = palette.steelHull.color.getHex();
    applyMaterialFinishToMaterials(palette as unknown as Record<string, THREE.Material>, 'desert_camo');
    assert.notEqual(palette.steelHull.color.getHex(), baseHex);
    applyMaterialFinishToMaterials(palette as unknown as Record<string, THREE.Material>, 'tactical');
    assert.equal(palette.steelHull.color.getHex(), baseHex);
  } finally {
    for (const mat of Object.values(palette)) {
      mat.dispose();
    }
  }
});

test('buildStudio3DWorld builds all 4 procedural worlds and applyExplodeFactorToUnit expands/restores cleanly', () => {
  const stubTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  stubTex.needsUpdate = true;
  const stubBundle = {
    turntableColor: stubTex as unknown as THREE.CanvasTexture,
    apronColor: stubTex as unknown as THREE.CanvasTexture,
    sandBump: stubTex as unknown as THREE.CanvasTexture,
    sandColor: stubTex as unknown as THREE.CanvasTexture,
    roadColor: stubTex as unknown as THREE.CanvasTexture,
    contactShadow: stubTex as unknown as THREE.CanvasTexture,
    dispose: () => stubTex.dispose()
  };

  const palette = createPaletteForFaction('blue');
  try {
    assert.equal(STUDIO_3D_SCENES.length, 4);
    for (const sc of STUDIO_3D_SCENES) {
      const world = buildStudio3DWorld({
        sceneId: sc.id,
        focusActorId: 'patriot_sam',
        faction: 'blue',
        materials: palette,
        textures: stubBundle,
        isSoftwareGl: false
      });
      assert.ok(world.interactiveUnits.length >= 1, `scene ${sc.id} should spawn at least 1 interactive unit`);
      const hero = world.heroUnitGroup ?? world.interactiveUnits[0].group;
      const before = hero.children.map((c) => c.position.clone());
      applyExplodeFactorToUnit(hero, 1.0);
      const movedCount = hero.children.filter((c, i) => !c.position.equals(before[i])).length;
      assert.ok(movedCount >= 3, `scene ${sc.id} exploded view should separate multi-part meshes`);
      applyExplodeFactorToUnit(hero, 0);
      hero.children.forEach((c, i) => {
        assert.ok(c.position.distanceTo(before[i]) < 1e-6);
      });
      world.dispose();
      disposeObject3D(world.root);
    }
  } finally {
    stubBundle.dispose();
    for (const mat of Object.values(palette)) {
      mat.dispose();
    }
  }
});
