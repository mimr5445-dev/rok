import * as THREE from 'three';
import { SharedMaterials, addMesh, createExtrudedPoly } from '../unit3dPalette';

function addDeckParkedHornet(parent: THREE.Object3D, m: SharedMaterials, x: number, y: number, z: number, yaw: number): void {
  const jet = new THREE.Group();
  jet.position.set(x, y, z);
  jet.rotation.y = yaw;
  addMesh(jet, new THREE.BoxGeometry(0.24, 0.03, 0.05), m.steelLight, 0, 0.02, 0);
  addMesh(jet, new THREE.BoxGeometry(0.08, 0.015, 0.2), m.steelLight, -0.02, 0.022, 0);
  addMesh(jet, new THREE.BoxGeometry(0.06, 0.02, 0.04), m.canopyBlue, 0.05, 0.04, 0);
  parent.add(jet);
}

function buildNimitzCarrier3D(m: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // Lower waterline steel hull (grounded at y = 0)
  const lowerHull = createExtrudedPoly(
    [
      [-1.08, -0.26],
      [0.72, -0.26],
      [1.14, 0],
      [0.72, 0.26],
      [-1.08, 0.26]
    ],
    0.18,
    0.02
  );
  addMesh(g, lowerHull, m.armorDarkSlate, 0, 0, 0);

  // Hangar bay + starboard/port sponsons
  addMesh(g, new THREE.BoxGeometry(1.7, 0.14, 0.56), m.steelHull, -0.05, 0.24, 0);

  // Asymmetric angled CVN-68 flight deck
  const deckGeo = createExtrudedPoly(
    [
      [-1.12, -0.36],
      [-0.12, -0.48],
      [0.44, -0.44],
      [1.16, -0.18],
      [1.16, 0.22],
      [0.42, 0.42],
      [-0.25, 0.42],
      [-1.12, 0.28]
    ],
    0.055,
    0.015
  );
  addMesh(g, deckGeo, m.steelDeck, 0, 0.31, 0);

  // Angled landing strip + yellow foul line + runway centerline
  const strip = addMesh(g, new THREE.BoxGeometry(1.48, 0.01, 0.028), m.helipadYellow, -0.22, 0.372, -0.12);
  strip.rotation.y = 0.24;
  const edgeLine = addMesh(g, new THREE.BoxGeometry(1.44, 0.01, 0.018), m.whitePaint, -0.24, 0.372, -0.24);
  edgeLine.rotation.y = 0.24;

  // Dual Bow Steam Catapult Grooves + Raised Blast Deflector Shields
  for (const zCat of [-0.04, 0.1]) {
    addMesh(g, new THREE.BoxGeometry(0.76, 0.012, 0.022), m.steelLight, 0.62, 0.372, zCat);
    const shield = addMesh(g, new THREE.BoxGeometry(0.06, 0.075, 0.09), m.armorSlate, 0.22, 0.4, zCat);
    shield.rotation.z = -0.55;
  }

  // Starboard Aircraft Elevators
  addMesh(g, new THREE.BoxGeometry(0.24, 0.04, 0.12), m.armorSlate, -0.28, 0.35, 0.42);
  addMesh(g, new THREE.BoxGeometry(0.22, 0.04, 0.12), m.armorSlate, 0.48, 0.35, 0.38);

  // Faction deck striping
  addMesh(g, new THREE.BoxGeometry(0.26, 0.012, 0.045), m.factionAccent, 0.88, 0.374, 0.18);

  // Starboard Island Superstructure / Bridge + Windows + Mast + Phased Radar
  addMesh(g, new THREE.BoxGeometry(0.46, 0.24, 0.15), m.steelHull, -0.02, 0.48, 0.32);
  addMesh(g, new THREE.BoxGeometry(0.28, 0.1, 0.17), m.canopyBlue, 0.04, 0.61, 0.32);
  addMesh(g, new THREE.BoxGeometry(0.2, 0.12, 0.13), m.steelLight, -0.04, 0.68, 0.32);
  addMesh(g, new THREE.CylinderGeometry(0.02, 0.032, 0.26, 8), m.gunmetal, -0.06, 0.82, 0.32);

  // Rotating Phased Radar Group on Island Mast
  const radarDishGroup = new THREE.Group();
  radarDishGroup.position.set(-0.06, 0.94, 0.32);
  addMesh(radarDishGroup, new THREE.BoxGeometry(0.18, 0.04, 0.03), m.whitePaint, 0, 0, 0);
  addMesh(radarDishGroup, new THREE.BoxGeometry(0.04, 0.06, 0.04), m.factionBeacon, 0, 0.04, 0);
  g.add(radarDishGroup);
  g.userData.radarDishGroup = radarDishGroup;

  // Deck Rim Surface-to-Air Missile Launcher System (matching Card Section 02)
  addMesh(g, new THREE.CylinderGeometry(0.05, 0.06, 0.08, 8), m.armorDarkSlate, -0.88, 0.39, 0.26);
  const samPod = addMesh(g, new THREE.BoxGeometry(0.14, 0.07, 0.08), m.steelLight, -0.88, 0.45, 0.26);
  samPod.rotation.z = 0.42;

  // 3 Parked F/A-18 Hornet Jets (catapult ready + aft deck)
  addDeckParkedHornet(g, m, 0.42, 0.37, 0.03, 0.02);
  addDeckParkedHornet(g, m, -0.58, 0.37, -0.22, -0.35);
  addDeckParkedHornet(g, m, -0.82, 0.37, -0.14, -0.4);

  return g;
}

export function buildNavalUnit3D(actorId: string, m: SharedMaterials): THREE.Group | null {
  if (actorId === 'nimitz_carrier') {
    return buildNimitzCarrier3D(m);
  }
  return null;
}
