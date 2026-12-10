import * as THREE from 'three';
import { SharedMaterials, addMesh } from '../unit3dPalette';

function buildYemeniCombatant3D(m: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // Tactical ground ring / faction baseplate
  addMesh(g, new THREE.CylinderGeometry(0.42, 0.46, 0.035, 20), m.factionAccent, 0, 0.018, 0);

  // Heavy combat boots (grounded at y = 0.035)
  for (const side of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.18, 0.14, 0.11), m.rubberTrack, 0.03, 0.1, side * 0.11);
  }

  // Lower traditional robe (Thobe)
  const thobeLower = addMesh(g, new THREE.CylinderGeometry(0.19, 0.27, 0.44, 14), m.clothSand, 0, 0.36, 0);
  thobeLower.scale.set(0.86, 1, 1.15);

  // Upper torso / jacket over thobe
  const torso = addMesh(g, new THREE.BoxGeometry(0.24, 0.38, 0.36), m.armorDesertDark, -0.01, 0.72, 0);
  torso.castShadow = true;

  // Ammo chest rig with 4 curved AK mag pouches
  addMesh(g, new THREE.BoxGeometry(0.08, 0.2, 0.32), m.armorOliveDark, 0.12, 0.72, 0);
  for (const zOff of [-0.1, -0.035, 0.035, 0.1]) {
    addMesh(g, new THREE.BoxGeometry(0.05, 0.14, 0.045), m.armorOlive, 0.16, 0.71, zOff);
  }

  // Waist belt + curved traditional Jambiya dagger on front-right hip
  addMesh(g, new THREE.BoxGeometry(0.27, 0.07, 0.38), m.woodBrown, 0.01, 0.54, 0);
  const jambiyaSheath = addMesh(g, new THREE.ConeGeometry(0.035, 0.19, 8), m.brassGold, 0.16, 0.5, 0.07);
  jambiyaSheath.rotation.z = 0.9;
  jambiyaSheath.rotation.x = 0.35;
  addMesh(g, new THREE.CylinderGeometry(0.022, 0.024, 0.07, 8), m.turbanTan, 0.14, 0.57, 0.02);

  // Head + beard + traditional wrapped turban (Imamah)
  addMesh(g, new THREE.SphereGeometry(0.125, 14, 12), m.skinTone, 0.01, 1.03, 0);
  const beard = addMesh(g, new THREE.SphereGeometry(0.095, 10, 8), m.suitDark, 0.045, 0.97, 0);
  beard.scale.set(0.95, 0.85, 0.9);
  const turbanBase = addMesh(g, new THREE.CylinderGeometry(0.145, 0.135, 0.13, 14), m.turbanTan, -0.005, 1.13, 0);
  turbanBase.rotation.z = 0.12;
  const turbanFold = addMesh(g, new THREE.TorusGeometry(0.12, 0.042, 8, 16), m.clothSand, -0.005, 1.14, 0);
  turbanFold.rotation.x = Math.PI / 2 - 0.12;

  // Articulated arms & AK-style 7.62x39mm assault rifle inside recoilGroup
  const recoilGroup = new THREE.Group();
  recoilGroup.position.set(0, 0, 0);
  recoilGroup.userData.baseX = 0;

  // Arms gripping rifle
  const rightArm = addMesh(g, new THREE.BoxGeometry(0.26, 0.09, 0.09), m.armorDesertDark, 0.13, 0.77, 0.18);
  rightArm.rotation.y = 0.35;
  const leftArm = addMesh(g, new THREE.BoxGeometry(0.3, 0.085, 0.085), m.armorDesertDark, 0.22, 0.78, -0.14);
  leftArm.rotation.y = -0.42;

  // AK wooden buttstock & receiver & handguard
  const stock = addMesh(recoilGroup, new THREE.BoxGeometry(0.22, 0.08, 0.042), m.woodBrown, 0.02, 0.77, 0.06);
  stock.rotation.z = -0.08;
  addMesh(recoilGroup, new THREE.BoxGeometry(0.28, 0.075, 0.048), m.gunmetal, 0.24, 0.79, 0.04);
  addMesh(recoilGroup, new THREE.BoxGeometry(0.16, 0.06, 0.044), m.woodBrown, 0.43, 0.79, 0.04);

  // Pistol grip
  const grip = addMesh(recoilGroup, new THREE.BoxGeometry(0.045, 0.11, 0.036), m.woodBrown, 0.16, 0.72, 0.04);
  grip.rotation.z = -0.3;

  // Curved 7.62x39mm steel magazine
  const magUpper = addMesh(recoilGroup, new THREE.BoxGeometry(0.055, 0.12, 0.034), m.armorDarkSlate, 0.29, 0.71, 0.04);
  magUpper.rotation.z = 0.24;
  const magTip = addMesh(recoilGroup, new THREE.BoxGeometry(0.052, 0.1, 0.032), m.armorDarkSlate, 0.32, 0.61, 0.04);
  magTip.rotation.z = 0.52;

  // Gas tube + long 7.62 barrel + front sight post
  const barrel = addMesh(recoilGroup, new THREE.CylinderGeometry(0.014, 0.016, 0.36, 8), m.gunmetal, 0.64, 0.80, 0.04);
  barrel.rotation.z = -Math.PI / 2;
  const gasTube = addMesh(recoilGroup, new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), m.gunmetal, 0.54, 0.825, 0.04);
  gasTube.rotation.z = -Math.PI / 2;
  addMesh(recoilGroup, new THREE.BoxGeometry(0.022, 0.045, 0.02), m.gunmetal, 0.74, 0.83, 0.04);

  g.add(recoilGroup);
  g.userData.recoilGroup = recoilGroup;
  return g;
}

export function buildInfantryUnit3D(actorId: string, m: SharedMaterials): THREE.Group | null {
  if (actorId === 'yemeni_combatant') {
    return buildYemeniCombatant3D(m);
  }
  return null;
}
