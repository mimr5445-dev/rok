import * as THREE from 'three';
import { Faction } from '../core/types';
import { buildUnit3DModel } from './unit3dModels';
import { SharedMaterials } from './unit3dPalette';
import {
  ProceduralTextureBundle,
  buildProceduralBoulderInstancedMesh,
  buildProceduralRadarOutpostTower,
  createContactShadowMesh,
  createOceanWaveMaterial
} from './scene3dProceduralAssets';

export type Studio3DSceneId = 'showcase' | 'desert_outpost' | 'naval_strait' | 'armored_convoy';

export interface Studio3DSceneMeta {
  id: Studio3DSceneId;
  titleAr: string;
  subtitleAr: string;
  skyHex: number;
  fogDensity: number;
}

export const STUDIO_3D_SCENES: ReadonlyArray<Studio3DSceneMeta> = [
  {
    id: 'showcase',
    titleAr: 'منصة العرض الاستوديو',
    subtitleAr: 'منصة عرض هندسية بسطح معدني مصقول وتفكيك أجزاء الآليات',
    skyHex: 0x091016,
    fogDensity: 0.022
  },
  {
    id: 'desert_outpost',
    titleAr: 'القاعدة الصحراوية والدفاع الجوي',
    subtitleAr: 'منظومة باتريوت وهيمارس وفالانكس مع برج رادار وكثبان صخرية',
    skyHex: 0x161412,
    fogDensity: 0.026
  },
  {
    id: 'naval_strait',
    titleAr: 'المضيق البحري وحاملة الطائرات',
    subtitleAr: 'بحر PBR متموج لحظياً، حاملة نيمتز، ومسيّرة فولكان الشبحية',
    skyHex: 0x081622,
    fogDensity: 0.022
  },
  {
    id: 'armored_convoy',
    titleAr: 'مسار الرتل المدرع',
    subtitleAr: 'طريق تكتيكي وسط الممر الصخري بآليات القتال والإنزال والمسيّرة',
    skyHex: 0x11161c,
    fogDensity: 0.024
  }
];

export interface Built3DWorld {
  root: THREE.Group;
  heroUnitGroup: THREE.Group | null;
  interactiveUnits: Array<{
    actorId: string;
    group: THREE.Group;
    basePos: THREE.Vector3;
  }>;
  animatedParts: Array<{
    object: THREE.Object3D;
    kind: 'rotor' | 'tailRotor' | 'prop' | 'radar' | 'recoil' | 'droneOrbit' | 'turntable';
    baseY?: number;
  }>;
  oceanUniforms: { uTime: { value: number } } | null;
  dispose: () => void;
}

function registerExplodableParts(unitGroup: THREE.Group): void {
  const box = new THREE.Box3().setFromObject(unitGroup);
  const center = new THREE.Vector3();
  box.getCenter(center);

  unitGroup.children.forEach((child) => {
    child.userData.explodeBasePos = child.position.clone();
    const childBox = new THREE.Box3().setFromObject(child);
    const childCenter = new THREE.Vector3();
    childBox.getCenter(childCenter);
    const dir = childCenter.sub(center);
    if (dir.lengthSq() < 0.002) {
      dir.set(0, 0.55, 0);
    } else {
      dir.y = Math.max(0.18, dir.y * 1.45 + 0.25);
      dir.normalize();
    }
    child.userData.explodeDir = dir;
  });
}

export function applyExplodeFactorToUnit(unitGroup: THREE.Group | null, explodeFactor: number): void {
  if (!unitGroup) return;
  unitGroup.children.forEach((child) => {
    const base = child.userData.explodeBasePos as THREE.Vector3 | undefined;
    const dir = child.userData.explodeDir as THREE.Vector3 | undefined;
    if (!base || !dir) return;
    child.position.set(
      base.x + dir.x * explodeFactor * 0.92,
      base.y + dir.y * explodeFactor * 0.92,
      base.z + dir.z * explodeFactor * 0.92
    );
  });
}

function collectAnimatedParts(
  unitGroup: THREE.Group,
  list: Built3DWorld['animatedParts']
): void {
  const rotor = unitGroup.userData.rotorGroup as THREE.Object3D | undefined;
  if (rotor) list.push({ object: rotor, kind: 'rotor' });
  const tailRotor = unitGroup.userData.tailRotorGroup as THREE.Object3D | undefined;
  if (tailRotor) list.push({ object: tailRotor, kind: 'tailRotor' });
  const prop = unitGroup.userData.propGroup as THREE.Object3D | undefined;
  if (prop) list.push({ object: prop, kind: 'prop' });
  const radar = unitGroup.userData.radarDishGroup as THREE.Object3D | undefined;
  if (radar) list.push({ object: radar, kind: 'radar' });
  const recoil = unitGroup.userData.recoilGroup as THREE.Object3D | undefined;
  if (recoil) list.push({ object: recoil, kind: 'recoil' });
}

function addRaycastProxy(
  unitGroup: THREE.Group,
  actorId: string,
  size: [number, number, number]
): void {
  const proxyGeo = new THREE.BoxGeometry(size[0], size[1], size[2]);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const proxy = new THREE.Mesh(proxyGeo, proxyMat);
  proxy.position.set(0, size[1] * 0.5, 0);
  proxy.layers.set(1);
  proxy.userData.actorId = actorId;
  unitGroup.add(proxy);
}

function createSculptedGroundMesh(
  width: number,
  depth: number,
  segments: number,
  texBundle: ProceduralTextureBundle,
  heightFn: (x: number, z: number) => number
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, heightFn(x, z));
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    map: texBundle.sandColor,
    bumpMap: texBundle.sandBump,
    bumpScale: 0.09,
    roughness: 0.88,
    metalness: 0.04
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildStudio3DWorld(options: {
  sceneId: Studio3DSceneId;
  focusActorId: string;
  faction: Faction;
  materials: SharedMaterials;
  textures: ProceduralTextureBundle;
  isSoftwareGl: boolean;
}): Built3DWorld {
  const { sceneId, focusActorId, faction, materials, textures, isSoftwareGl } = options;
  const root = new THREE.Group();
  const interactiveUnits: Built3DWorld['interactiveUnits'] = [];
  const animatedParts: Built3DWorld['animatedParts'] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  let oceanUniforms: Built3DWorld['oceanUniforms'] = null;
  let heroUnitGroup: THREE.Group | null = null;

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const spawnUnit = (
    actorId: string,
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale = 1,
    isHero = false,
    shadowRx = 1.35,
    shadowRz = 1.0
  ): THREE.Group | null => {
    const unit = buildUnit3DModel(actorId, materials);
    if (!unit) return null;
    unit.position.set(x, y, z);
    unit.rotation.y = yaw;
    unit.scale.setScalar(scale);
    registerExplodableParts(unit);
    collectAnimatedParts(unit, animatedParts);
    addRaycastProxy(unit, actorId, [2.2, 1.4, 1.5]);

    if (y <= 0.25) {
      const shadowPlane = createContactShadowMesh(textures.contactShadow, shadowRx, shadowRz);
      shadowPlane.position.set(0, 0.015, 0);
      unit.add(shadowPlane);
      track(shadowPlane.geometry);
      track(shadowPlane.material as THREE.Material);
    }

    root.add(unit);
    interactiveUnits.push({ actorId, group: unit, basePos: unit.position.clone() });
    if (isHero) heroUnitGroup = unit;
    return unit;
  };

  if (sceneId === 'showcase') {
    // Architectural showroom floor
    const floorGeo = track(new THREE.CircleGeometry(24, 48));
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x0b1218,
        roughness: 0.72,
        metalness: 0.22
      })
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    root.add(floor);

    // Subtle concentric grid ring (offset +0.02y with polygonOffset to avoid z-fighting)
    const turntableGroup = new THREE.Group();
    const plinthBaseGeo = track(new THREE.CylinderGeometry(2.65, 2.88, 0.14, 48));
    const plinthBaseMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x18232b,
        roughness: 0.26,
        metalness: 0.78,
        anisotropy: 0.65
      })
    );
    const plinthBase = new THREE.Mesh(plinthBaseGeo, plinthBaseMat);
    plinthBase.position.y = 0.07;
    plinthBase.receiveShadow = true;
    turntableGroup.add(plinthBase);

    const dialGeo = track(new THREE.CylinderGeometry(2.48, 2.48, 0.025, 48));
    const dialMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.turntableColor,
        roughness: 0.42,
        metalness: 0.45,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    const dialMesh = new THREE.Mesh(dialGeo, dialMat);
    dialMesh.position.y = 0.155;
    dialMesh.receiveShadow = true;
    turntableGroup.add(dialMesh);

    const rimGeo = track(new THREE.TorusGeometry(2.58, 0.032, 12, 64));
    rimGeo.rotateX(Math.PI / 2);
    const rimMesh = new THREE.Mesh(rimGeo, materials.factionAccent);
    rimMesh.position.y = 0.15;
    turntableGroup.add(rimMesh);

    root.add(turntableGroup);
    animatedParts.push({ object: turntableGroup, kind: 'turntable' });

    const hero = spawnUnit(focusActorId, 0, 0.17, 0, -0.45, 1.48, true, 1.4, 1.15);
    if (hero) {
      // Mount inside turntable so rotation stays centered cleanly
      root.remove(hero);
      turntableGroup.add(hero);
    }
  } else if (sceneId === 'desert_outpost') {
    const terrain = createSculptedGroundMesh(44, 44, 48, textures, (x, z) => {
      const dist = Math.hypot(x, z);
      if (dist < 6.4) return 0;
      const ramp = Math.min(1, (dist - 6.4) / 7.5);
      const dune = Math.sin(x * 0.28) * Math.cos(z * 0.24) * 1.15 + Math.sin((x + z) * 0.16) * 0.6;
      const rim = Math.max(0, dist - 14) * 0.18;
      return ramp * (Math.max(0, dune + 0.5) + rim);
    });
    track(terrain.geometry);
    track(terrain.material as THREE.Material);
    root.add(terrain);

    // Concrete tactical apron (offset +0.025y)
    const apronGeo = track(new THREE.BoxGeometry(8.6, 0.06, 7.2));
    const apronMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.apronColor,
        roughness: 0.78,
        metalness: 0.08,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.position.set(0, 0.03, 0);
    apron.receiveShadow = true;
    root.add(apron);

    // Procedural radar outpost tower
    const tower = buildProceduralRadarOutpostTower(faction === 'red' ? 0xef4444 : 0x38bdf8);
    tower.group.position.set(-3.4, 0.06, -2.5);
    root.add(tower.group);
    animatedParts.push({ object: tower.dishPivot, kind: 'radar' });

    // Instanced desert boulders bounding the perimeter
    const placements = Array.from({ length: 28 }, (_, i) => {
      const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.12;
      const r = 7.4 + (i % 4) * 2.1;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      return {
        x,
        y: Math.max(0, Math.sin(x * 0.28) * Math.cos(z * 0.24) * 0.7),
        z,
        scale: 0.65 + (i % 5) * 0.24,
        rotY: angle * 1.7
      };
    });
    const rocks = buildProceduralBoulderInstancedMesh(placements.length, placements, 0x7c6a4d);
    track(rocks.geometry);
    track(rocks.material as THREE.Material);
    root.add(rocks);

    // Deploy air-defense battery + hero selector
    spawnUnit('patriot_sam', -1.8, 0.06, 1.1, 0.4, 1.05, focusActorId === 'patriot_sam');
    spawnUnit('cram_phalanx', 2.0, 0.06, 1.2, -0.5, 1.05, focusActorId === 'cram_phalanx');
    spawnUnit('himars_mlrs', 0.2, 0.06, -1.8, 0.15, 1.05, focusActorId === 'himars_mlrs');
    spawnUnit('oshkosh_jltv', 2.6, 0.06, -1.4, -0.9, 1.0, focusActorId === 'oshkosh_jltv');

    if (!['patriot_sam', 'cram_phalanx', 'himars_mlrs', 'oshkosh_jltv'].includes(focusActorId)) {
      spawnUnit(focusActorId, 0, focusActorId === 'vulcan_drone' ? 1.8 : 0.06, 0.3, -0.35, 1.12, true);
    } else if (!heroUnitGroup && interactiveUnits.length > 0) {
      heroUnitGroup = interactiveUnits[0].group;
    }
  } else if (sceneId === 'naval_strait') {
    const oceanSeg = isSoftwareGl ? 28 : 64;
    const oceanGeo = track(new THREE.PlaneGeometry(54, 54, oceanSeg, oceanSeg));
    oceanGeo.rotateX(-Math.PI / 2);
    const ocean = createOceanWaveMaterial(isSoftwareGl);
    track(ocean.material);
    oceanUniforms = ocean.uniforms;
    const oceanMesh = new THREE.Mesh(oceanGeo, ocean.material);
    oceanMesh.receiveShadow = true;
    root.add(oceanMesh);

    // Coastal basalt headlands framing left & right strait banks
    const headlandPlacements = Array.from({ length: 24 }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -12 + Math.floor(i / 2) * 2.1;
      const x = side * (6.8 + (i % 3) * 1.4);
      return { x, y: -0.05, z, scale: 1.15 + (i % 4) * 0.42, rotY: i * 0.9 };
    });
    const cliffs = buildProceduralBoulderInstancedMesh(headlandPlacements.length, headlandPlacements, 0x3b424c);
    track(cliffs.geometry);
    track(cliffs.material as THREE.Material);
    root.add(cliffs);

    // Nimitz Carrier centerpiece
    const carrier = spawnUnit('nimitz_carrier', 0, 0.06, 0.2, 0.22, 2.3, focusActorId === 'nimitz_carrier', 3.1, 1.4);
    if (carrier) {
      // Remove contact shadow from water surface
      const last = carrier.children[carrier.children.length - 1];
      if (last && (last as THREE.Mesh).material && !(last as THREE.Mesh).castShadow) {
        carrier.remove(last);
      }
    }

    // Patrolling Vulcan drone overhead
    const drone = spawnUnit('vulcan_drone', 2.4, 2.25, -1.2, 0.6, 1.05, focusActorId === 'vulcan_drone');
    if (drone) {
      animatedParts.push({ object: drone, kind: 'droneOrbit', baseY: 2.25 });
    }

    if (focusActorId !== 'nimitz_carrier' && focusActorId !== 'vulcan_drone') {
      const bargeGeo = track(new THREE.BoxGeometry(2.8, 0.28, 2.4));
      const bargeMat = track(
        new THREE.MeshStandardMaterial({
          map: textures.apronColor,
          roughness: 0.78,
          metalness: 0.12
        })
      );
      const barge = new THREE.Mesh(bargeGeo, bargeMat);
      barge.position.set(-2.9, 0.08, 2.5);
      barge.receiveShadow = true;
      barge.castShadow = true;
      root.add(barge);
      spawnUnit(focusActorId, -2.9, 0.22, 2.5, 0.55, 1.08, true);
    }
  } else if (sceneId === 'armored_convoy') {
    const terrain = createSculptedGroundMesh(44, 44, 44, textures, (x, z) => {
      if (Math.abs(z) < 2.2) return 0;
      const bank = Math.min(1, (Math.abs(z) - 2.2) / 4.2);
      return bank * (1.2 + Math.sin(x * 0.35 + z * 0.25) * 0.65);
    });
    track(terrain.geometry);
    track(terrain.material as THREE.Material);
    root.add(terrain);

    // Paved tactical asphalt highway
    const roadGeo = track(new THREE.PlaneGeometry(36, 3.6));
    roadGeo.rotateX(-Math.PI / 2);
    const roadMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.roadColor,
        roughness: 0.76,
        metalness: 0.06,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.position.y = 0.025;
    road.receiveShadow = true;
    root.add(road);

    // Canyon perimeter rocks via InstancedMesh
    const rocksData = Array.from({ length: 24 }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const x = -11 + Math.floor(i / 2) * 2.0;
      const z = side * (3.6 + (i % 3) * 1.4);
      return { x, y: 0.45, z, scale: 0.8 + (i % 4) * 0.3, rotY: i * 1.1 };
    });
    const canyonRocks = buildProceduralBoulderInstancedMesh(rocksData.length, rocksData, 0x695a46);
    track(canyonRocks.geometry);
    track(canyonRocks.material as THREE.Material);
    root.add(canyonRocks);

    // Convoy formation along road
    spawnUnit('het_dozer', 3.4, 0.03, 0, 0, 1.05, focusActorId === 'het_dozer');
    spawnUnit('oshkosh_jltv', 0.8, 0.03, 0.45, 0.06, 1.05, focusActorId === 'oshkosh_jltv');
    spawnUnit('hmmwv_humvee', -1.8, 0.03, -0.45, -0.05, 1.05, focusActorId === 'hmmwv_humvee');
    spawnUnit('technical_pickup', -4.2, 0.03, 0.35, 0.08, 1.05, focusActorId === 'technical_pickup');
    spawnUnit('yemeni_combatant', 1.8, 0.03, -1.25, 0.45, 0.95, focusActorId === 'yemeni_combatant', 0.55, 0.55);

    const drone = spawnUnit('vulcan_drone', -0.6, 2.35, -1.4, 0.15, 0.95, focusActorId === 'vulcan_drone');
    if (drone) {
      animatedParts.push({ object: drone, kind: 'droneOrbit', baseY: 2.35 });
    }

    if (!['het_dozer', 'oshkosh_jltv', 'hmmwv_humvee', 'technical_pickup', 'yemeni_combatant', 'vulcan_drone'].includes(focusActorId)) {
      spawnUnit(focusActorId, 0, 0.03, 1.5, -0.3, 1.1, true);
    }
  }

  return {
    root,
    heroUnitGroup,
    interactiveUnits,
    animatedParts,
    oceanUniforms,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    }
  };
}
