import * as THREE from 'three';
import { SharedMaterials, addMesh, createExtrudedPoly } from '../unit3dPalette';

function buildVulcanDrone3D(m: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // KD-12 "Vulcan" swept stealth flying-body airframe (facing +X)
  const airframeGeo = createExtrudedPoly(
    [
      [0.86, 0],
      [0.32, 0.15],
      [-0.28, 0.78],
      [-0.5, 0.78],
      [-0.42, 0.16],
      [-0.64, 0.11],
      [-0.64, -0.11],
      [-0.42, -0.16],
      [-0.5, -0.78],
      [-0.28, -0.78],
      [0.32, -0.15]
    ],
    0.085,
    0.018
  );
  addMesh(g, airframeGeo, m.stealthCharcoal, 0, 0.2, 0);

  // Chined dorsal stealth fuselage & internal HE shrapnel warhead bay spine
  const spine = addMesh(g, new THREE.ConeGeometry(0.15, 1.38, 6), m.armorDarkSlate, 0.1, 0.28, 0);
  spine.rotation.z = -Math.PI / 2;
  spine.scale.set(0.7, 1, 1.12);

  // Optical / IR Seeker Nose Dome & Impact Fuze Collar (Section 01 & 02)
  addMesh(g, new THREE.SphereGeometry(0.085, 12, 10), m.canopyBlue, 0.76, 0.25, 0);
  addMesh(g, new THREE.CylinderGeometry(0.06, 0.08, 0.08, 10), m.gunmetal, 0.69, 0.25, 0).rotation.z = -Math.PI / 2;
  addMesh(g, new THREE.SphereGeometry(0.052, 10, 8), m.canopyBlue, 0.44, 0.17, 0);

  // Twin canted stealth V-tail stabilizers & faction markings
  for (const side of [-1, 1]) {
    const vTail = addMesh(g, new THREE.BoxGeometry(0.28, 0.24, 0.03), m.armorSlate, -0.48, 0.35, side * 0.22);
    vTail.rotation.x = side * 0.56;
    vTail.rotation.z = 0.22;
    addMesh(g, new THREE.BoxGeometry(0.16, 0.025, 0.28), m.factionAccent, -0.22, 0.29, side * 0.48);
  }

  // Rear Pusher Propeller Hub & Spinning 2-Blade Propeller Group
  addMesh(g, new THREE.ConeGeometry(0.06, 0.14, 10), m.gunmetal, -0.68, 0.25, 0).rotation.z = Math.PI / 2;
  const propGroup = new THREE.Group();
  propGroup.position.set(-0.71, 0.25, 0);
  addMesh(propGroup, new THREE.BoxGeometry(0.025, 0.44, 0.045), m.steelLight, 0, 0, 0);
  addMesh(propGroup, new THREE.BoxGeometry(0.025, 0.045, 0.44), m.steelLight, 0, 0, 0);
  g.add(propGroup);
  g.userData.propGroup = propGroup;

  return g;
}

export function buildAirUnit3D(actorId: string, m: SharedMaterials): THREE.Group | null {
  if (actorId === 'vulcan_drone') {
    return buildVulcanDrone3D(m);
  }
  return null;
}
