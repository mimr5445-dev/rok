import * as THREE from 'three';
import { Faction } from '../core/types';

export interface FactionPalette {
  accentHex: number;
  emissiveHex: number;
}

export const FACTION_PALETTES: Record<Faction, FactionPalette> = {
  blue: { accentHex: 0x38bdf8, emissiveHex: 0x0284c7 },
  red: { accentHex: 0xef4444, emissiveHex: 0x991b1b },
  neutral: { accentHex: 0x94a3b8, emissiveHex: 0x475569 }
};

export interface SharedMaterials {
  armorDesert: THREE.MeshStandardMaterial;
  armorDesertDark: THREE.MeshStandardMaterial;
  armorOlive: THREE.MeshStandardMaterial;
  armorOliveDark: THREE.MeshStandardMaterial;
  armorSlate: THREE.MeshStandardMaterial;
  armorDarkSlate: THREE.MeshStandardMaterial;
  steelHull: THREE.MeshStandardMaterial;
  steelDeck: THREE.MeshStandardMaterial;
  steelLight: THREE.MeshStandardMaterial;
  stealthCharcoal: THREE.MeshStandardMaterial;
  stealthJetGray: THREE.MeshStandardMaterial;
  rubberTrack: THREE.MeshStandardMaterial;
  gunmetal: THREE.MeshStandardMaterial;
  chromeTrim: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  whitePaint: THREE.MeshStandardMaterial;
  beigeBody: THREE.MeshStandardMaterial;
  canopyBlue: THREE.MeshPhysicalMaterial;
  canopyGold: THREE.MeshPhysicalMaterial;
  afterburnerGlow: THREE.MeshStandardMaterial;
  headlightGlow: THREE.MeshStandardMaterial;
  warningAmber: THREE.MeshStandardMaterial;
  missileRed: THREE.MeshStandardMaterial;
  helipadYellow: THREE.MeshStandardMaterial;
  skinTone: THREE.MeshStandardMaterial;
  suitDark: THREE.MeshStandardMaterial;
  woodBrown: THREE.MeshStandardMaterial;
  turbanTan: THREE.MeshStandardMaterial;
  clothSand: THREE.MeshStandardMaterial;
  brassGold: THREE.MeshStandardMaterial;
  waterCyan: THREE.MeshStandardMaterial;
  factionAccent: THREE.MeshStandardMaterial;
  factionBeacon: THREE.MeshStandardMaterial;
}

export function createPaletteForFaction(faction: Faction): SharedMaterials {
  const fp = FACTION_PALETTES[faction] ?? FACTION_PALETTES.neutral;
  return {
    armorDesert: new THREE.MeshStandardMaterial({ color: 0xc2a974, roughness: 0.62, metalness: 0.16 }),
    armorDesertDark: new THREE.MeshStandardMaterial({ color: 0x8c7548, roughness: 0.68, metalness: 0.18 }),
    armorOlive: new THREE.MeshStandardMaterial({ color: 0x5c6e4e, roughness: 0.64, metalness: 0.15 }),
    armorOliveDark: new THREE.MeshStandardMaterial({ color: 0x3b4733, roughness: 0.72, metalness: 0.14 }),
    armorSlate: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.48, metalness: 0.35 }),
    armorDarkSlate: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.38 }),
    steelHull: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.48 }),
    steelDeck: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.22 }),
    steelLight: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.36, metalness: 0.55 }),
    stealthCharcoal: new THREE.MeshStandardMaterial({ color: 0x1f2733, roughness: 0.54, metalness: 0.34 }),
    stealthJetGray: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.38, metalness: 0.52 }),
    rubberTrack: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.05 }),
    gunmetal: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.78 }),
    chromeTrim: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.86, metalness: 0.04 }),
    concreteDark: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.06 }),
    whitePaint: new THREE.MeshStandardMaterial({ color: 0xdbe3ee, roughness: 0.56, metalness: 0.12 }),
    beigeBody: new THREE.MeshStandardMaterial({ color: 0xc8b288, roughness: 0.56, metalness: 0.16 }),
    canopyBlue: new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      emissive: 0x0369a1,
      emissiveIntensity: 0.28
    }),
    canopyGold: new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      roughness: 0.1,
      metalness: 0.65,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      emissive: 0xb45309,
      emissiveIntensity: 0.2
    }),
    afterburnerGlow: new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 1.4,
      roughness: 0.3,
      metalness: 0.1
    }),
    headlightGlow: new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfef08a,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.1
    }),
    warningAmber: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.22,
      roughness: 0.45,
      metalness: 0.25
    }),
    missileRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.28 }),
    helipadYellow: new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.55,
      metalness: 0.1,
      emissive: 0xca8a04,
      emissiveIntensity: 0.18
    }),
    skinTone: new THREE.MeshStandardMaterial({ color: 0xf3d1a4, roughness: 0.68, metalness: 0.02 }),
    suitDark: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.08 }),
    woodBrown: new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.74, metalness: 0.04 }),
    turbanTan: new THREE.MeshStandardMaterial({ color: 0xb79968, roughness: 0.84, metalness: 0.02 }),
    clothSand: new THREE.MeshStandardMaterial({ color: 0x9b8868, roughness: 0.86, metalness: 0.02 }),
    brassGold: new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.28, metalness: 0.82 }),
    waterCyan: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.2
    }),
    factionAccent: new THREE.MeshStandardMaterial({
      color: fp.accentHex,
      emissive: fp.emissiveHex,
      emissiveIntensity: 0.32,
      roughness: 0.38,
      metalness: 0.3
    }),
    factionBeacon: new THREE.MeshStandardMaterial({
      color: fp.accentHex,
      emissive: fp.accentHex,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.2
    })
  };
}

export function createExtrudedPoly(
  pts: Array<[number, number]>,
  height: number,
  bevel = 0.025
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    steps: 1
  });
  // Rotate so (x, y) planform sits on X/Z ground and extrusion depth goes UP along +Y
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function disposeObject3D(root: THREE.Object3D): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.geometry && !seenGeo.has(m.geometry)) {
      seenGeo.add(m.geometry);
      m.geometry.dispose();
    }
  });
}
