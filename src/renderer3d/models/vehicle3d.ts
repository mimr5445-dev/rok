import * as THREE from 'three';
import { SharedMaterials, addMesh } from '../unit3dPalette';

function addWheels(
  g: THREE.Group,
  m: SharedMaterials,
  xs: number[],
  halfTrack: number,
  radius: number,
  width: number
): void {
  for (const wx of xs) {
    for (const wz of [-halfTrack, halfTrack]) {
      const tire = addMesh(g, new THREE.CylinderGeometry(radius, radius, width, 16), m.rubberTrack, wx, radius, wz);
      tire.rotation.x = Math.PI / 2;
      const hub = addMesh(
        g,
        new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.015, 10),
        m.armorDesertDark,
        wx,
        radius,
        wz
      );
      hub.rotation.x = Math.PI / 2;
    }
  }
}

function buildTechnicalPickup3D(m: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // Heavy 4x4 tires + steel rims at corners (grounded at y = 0)
  for (const wx of [-0.54, 0.56]) {
    for (const wz of [-0.46, 0.46]) {
      const tire = addMesh(g, new THREE.CylinderGeometry(0.21, 0.21, 0.14, 16), m.rubberTrack, wx, 0.21, wz);
      tire.rotation.x = Math.PI / 2;
      const hub = addMesh(g, new THREE.CylinderGeometry(0.11, 0.11, 0.15, 10), m.steelLight, wx, 0.21, wz);
      hub.rotation.x = Math.PI / 2;
    }
  }

  // Chassis frame + wheel arch skirts + steel bumpers
  addMesh(g, new THREE.BoxGeometry(1.78, 0.12, 0.78), m.armorDarkSlate, 0.0, 0.22, 0);
  addMesh(g, new THREE.BoxGeometry(0.12, 0.11, 0.9), m.gunmetal, 0.92, 0.26, 0);
  addMesh(g, new THREE.BoxGeometry(0.1, 0.1, 0.88), m.gunmetal, -0.92, 0.25, 0);

  // 70-Series Hood, Front Grille, Headlights & Faction Trim
  addMesh(g, new THREE.BoxGeometry(0.56, 0.26, 0.84), m.armorDesert, 0.62, 0.4, 0);
  addMesh(g, new THREE.BoxGeometry(0.04, 0.16, 0.62), m.armorDarkSlate, 0.9, 0.4, 0);
  for (const lz of [-0.33, 0.33]) {
    addMesh(g, new THREE.BoxGeometry(0.05, 0.09, 0.12), m.headlightGlow, 0.9, 0.4, lz);
  }
  addMesh(g, new THREE.BoxGeometry(0.54, 0.04, 0.88), m.factionAccent, 0.62, 0.54, 0);

  // Single Cab with raked windshield + side mirrors
  addMesh(g, new THREE.BoxGeometry(0.54, 0.4, 0.82), m.armorDesert, 0.15, 0.66, 0);
  const windshield = addMesh(g, new THREE.BoxGeometry(0.08, 0.26, 0.74), m.canopyBlue, 0.42, 0.72, 0);
  windshield.rotation.z = 0.28;
  addMesh(g, new THREE.BoxGeometry(0.44, 0.05, 0.84), m.armorDesertDark, 0.14, 0.88, 0);

  // Open Rear Cargo Bed (side walls + tailgate + floor + ammo crates)
  addMesh(g, new THREE.BoxGeometry(0.84, 0.08, 0.82), m.armorDesertDark, -0.5, 0.33, 0);
  addMesh(g, new THREE.BoxGeometry(0.86, 0.28, 0.07), m.armorDesert, -0.5, 0.48, -0.39);
  addMesh(g, new THREE.BoxGeometry(0.86, 0.28, 0.07), m.armorDesert, -0.5, 0.48, 0.39);
  addMesh(g, new THREE.BoxGeometry(0.07, 0.28, 0.84), m.armorDesert, -0.9, 0.48, 0);
  addMesh(g, new THREE.BoxGeometry(0.24, 0.14, 0.2), m.armorOliveDark, -0.72, 0.44, -0.22);
  addMesh(g, new THREE.BoxGeometry(0.24, 0.14, 0.2), m.armorOliveDark, -0.72, 0.44, 0.22);

  // Irregular Fighters / Crew inside Cargo Bed
  for (const zCrew of [-0.21, 0.21]) {
    addMesh(g, new THREE.BoxGeometry(0.15, 0.22, 0.16), m.clothSand, -0.44, 0.54, zCrew);
    addMesh(g, new THREE.SphereGeometry(0.085, 10, 8), m.turbanTan, -0.44, 0.71, zCrew);
  }
  // Gunner standing behind 12.7mm pedestal mount
  addMesh(g, new THREE.BoxGeometry(0.17, 0.34, 0.2), m.armorOliveDark, -0.62, 0.66, 0);
  addMesh(g, new THREE.SphereGeometry(0.09, 10, 8), m.turbanTan, -0.6, 0.9, 0);

  // 360° Swivel Pedestal Mount + 12.7mm DShK/NSV Heavy Machine Gun (recoilGroup)
  addMesh(g, new THREE.CylinderGeometry(0.055, 0.085, 0.48, 10), m.gunmetal, -0.36, 0.61, 0);
  addMesh(g, new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12), m.armorDarkSlate, -0.36, 0.84, 0);

  const recoilGroup = new THREE.Group();
  recoilGroup.position.set(-0.36, 0.92, 0);
  recoilGroup.userData.baseX = -0.36;

  addMesh(recoilGroup, new THREE.BoxGeometry(0.36, 0.12, 0.12), m.gunmetal, 0.05, 0, 0);
  addMesh(recoilGroup, new THREE.BoxGeometry(0.16, 0.13, 0.11), m.armorOlive, 0.02, -0.02, -0.15);
  addMesh(recoilGroup, new THREE.BoxGeometry(0.09, 0.04, 0.12), m.brassGold, 0.04, 0.02, -0.09);
  const barrel = addMesh(recoilGroup, new THREE.CylinderGeometry(0.024, 0.032, 0.68, 10), m.gunmetal, 0.52, 0.015, 0);
  barrel.rotation.z = -Math.PI / 2;
  addMesh(recoilGroup, new THREE.BoxGeometry(0.09, 0.065, 0.055), m.armorDarkSlate, 0.86, 0.015, 0);

  g.add(recoilGroup);
  g.userData.recoilGroup = recoilGroup;
  return g;
}

function buildPatriotSam3D(m: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // Tractor front axles + Semi-trailer rear dual axles
  addWheels(g, m, [0.76, 0.34, -0.58, -0.84], 0.42, 0.18, 0.12);

  // Heavy tractor chassis & lowboy trailer bed
  addMesh(g, new THREE.BoxGeometry(1.94, 0.11, 0.72), m.armorDarkSlate, -0.02, 0.21, 0);
  addMesh(g, new THREE.BoxGeometry(1.18, 0.09, 0.82), m.armorDesertDark, -0.44, 0.27, 0);

  // HEMTT Flat-Nose Armored Cab + Split Windshield + Faction Accent
  addMesh(g, new THREE.BoxGeometry(0.56, 0.44, 0.8), m.armorDesert, 0.68, 0.48, 0);
  addMesh(g, new THREE.BoxGeometry(0.05, 0.18, 0.68), m.canopyBlue, 0.96, 0.54, 0);
  for (const lz of [-0.3, 0.3]) {
    addMesh(g, new THREE.BoxGeometry(0.04, 0.07, 0.11), m.headlightGlow, 0.97, 0.34, lz);
  }
  addMesh(g, new THREE.BoxGeometry(0.54, 0.04, 0.82), m.factionAccent, 0.68, 0.71, 0);

  // Power unit / equipment box behind cab
  addMesh(g, new THREE.BoxGeometry(0.28, 0.32, 0.72), m.armorDesertDark, 0.22, 0.42, 0);
  // Stabilizer outrigger feet on trailer
  for (const sz of [-0.46, 0.46]) {
    addMesh(g, new THREE.BoxGeometry(0.12, 0.2, 0.08), m.gunmetal, -0.26, 0.16, sz);
  }

  // M903 Turntable Base + Elevated 4-Tube Patriot Missile Canisters (angled at ~38 deg)
  addMesh(g, new THREE.CylinderGeometry(0.28, 0.32, 0.12, 16), m.armorDarkSlate, -0.56, 0.36, 0);

  const launcher = new THREE.Group();
  launcher.position.set(-0.52, 0.52, 0);
  launcher.rotation.z = 0.64; // tilted upward toward forward +X

  // Cradle frame + hydraulic lift struts
  addMesh(launcher, new THREE.BoxGeometry(0.76, 0.1, 0.72), m.armorDarkSlate, 0, -0.14, 0);
  // 2x2 quad missile canister array
  for (const cy of [0.02, 0.26]) {
    for (const cz of [-0.19, 0.19]) {
      addMesh(launcher, new THREE.BoxGeometry(0.92, 0.2, 0.24), m.armorDesert, 0.05, cy, cz);
      // Ribbed bands & front missile nose cover
      addMesh(launcher, new THREE.BoxGeometry(0.04, 0.21, 0.25), m.armorDesertDark, -0.25, cy, cz);
      addMesh(launcher, new THREE.BoxGeometry(0.04, 0.21, 0.25), m.armorDesertDark, 0.25, cy, cz);
      addMesh(launcher, new THREE.BoxGeometry(0.03, 0.16, 0.18), m.steelDeck, 0.51, cy, cz);
    }
  }
  // Comms mast antenna
  addMesh(g, new THREE.CylinderGeometry(0.014, 0.018, 0.72, 8), m.gunmetal, -0.92, 0.64, -0.34);
  addMesh(g, new THREE.SphereGeometry(0.045, 8, 8), m.factionBeacon, -0.92, 1.0, -0.34);

  g.add(launcher);
  return g;
}

function buildHimarsMlrs3D(m: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // 6x6 FMTV Chassis Wheels
  addWheels(g, m, [0.64, -0.3, -0.68], 0.42, 0.19, 0.13);

  // Heavy Chassis Frame + Front Bumper
  addMesh(g, new THREE.BoxGeometry(1.76, 0.12, 0.72), m.armorDarkSlate, -0.02, 0.22, 0);
  addMesh(g, new THREE.BoxGeometry(0.1, 0.12, 0.84), m.gunmetal, 0.88, 0.27, 0);

  // Armored FMTV Cab + Sloped Armored Windshield + Faction Accent
  addMesh(g, new THREE.BoxGeometry(0.56, 0.48, 0.82), m.armorDesert, 0.58, 0.5, 0);
  addMesh(g, new THREE.BoxGeometry(0.06, 0.18, 0.7), m.canopyBlue, 0.86, 0.56, 0);
  for (const lz of [-0.31, 0.31]) {
    addMesh(g, new THREE.BoxGeometry(0.04, 0.07, 0.11), m.headlightGlow, 0.87, 0.34, lz);
  }
  addMesh(g, new THREE.BoxGeometry(0.52, 0.04, 0.84), m.factionAccent, 0.58, 0.75, 0);

  // Rear Turntable + Armored Launcher Module (M270-style 6-rocket GMLRS Pod)
  addMesh(g, new THREE.CylinderGeometry(0.24, 0.28, 0.12, 14), m.armorDarkSlate, -0.38, 0.33, 0);

  const pod = new THREE.Group();
  pod.position.set(-0.38, 0.56, 0);
  pod.rotation.z = 0.28; // tactical ready elevation

  // Pod armored housing
  addMesh(pod, new THREE.BoxGeometry(1.02, 0.4, 0.72), m.armorDesert, -0.02, 0.08, 0);
  addMesh(pod, new THREE.BoxGeometry(0.96, 0.08, 0.76), m.armorDesertDark, -0.02, -0.1, 0);
  addMesh(pod, new THREE.BoxGeometry(0.14, 0.34, 0.68), m.armorDesertDark, 0.44, 0.08, 0);
  // 6 GMLRS rocket tube nozzles (2 rows x 3 cols)
  for (const ry of [0.16, 0.01]) {
    for (const rz of [-0.2, 0, 0.2]) {
      const tube = addMesh(pod, new THREE.CylinderGeometry(0.062, 0.062, 0.1, 12), m.gunmetal, 0.52, ry, rz);
      tube.rotation.z = Math.PI / 2;
      const cap = addMesh(pod, new THREE.CylinderGeometry(0.04, 0.04, 0.04, 10), m.warningAmber, 0.56, ry, rz);
      cap.rotation.z = Math.PI / 2;
    }
  }
  // Rear blast shield
  addMesh(pod, new THREE.BoxGeometry(0.06, 0.36, 0.68), m.steelDeck, -0.52, 0.08, 0);

  g.add(pod);
  return g;
}

function buildCramPhalanx3D(m: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // 8x8 HEMTT Tractor + Flatbed Wheels
  addWheels(g, m, [0.76, 0.38, -0.44, -0.8], 0.42, 0.18, 0.12);

  // Long HEMTT Frame & Flatbed
  addMesh(g, new THREE.BoxGeometry(1.94, 0.12, 0.74), m.armorDarkSlate, -0.02, 0.22, 0);
  addMesh(g, new THREE.BoxGeometry(1.28, 0.08, 0.82), m.armorDesertDark, -0.34, 0.3, 0);

  // HEMTT Armored Cab
  addMesh(g, new THREE.BoxGeometry(0.52, 0.42, 0.8), m.armorDesert, 0.68, 0.48, 0);
  addMesh(g, new THREE.BoxGeometry(0.05, 0.17, 0.68), m.canopyBlue, 0.94, 0.54, 0);
  for (const lz of [-0.3, 0.3]) {
    addMesh(g, new THREE.BoxGeometry(0.04, 0.07, 0.1), m.headlightGlow, 0.95, 0.34, lz);
  }
  addMesh(g, new THREE.BoxGeometry(0.5, 0.04, 0.82), m.factionAccent, 0.68, 0.7, 0);

  // Rear APU Generator Box (dark slate matching reference image)
  addMesh(g, new THREE.BoxGeometry(0.46, 0.34, 0.72), m.armorDarkSlate, -0.76, 0.5, 0);
  addMesh(g, new THREE.BoxGeometry(0.36, 0.08, 0.62), m.armorSlate, -0.76, 0.7, 0);

  // Phalanx C-RAM Turret Base + Iconic White Radome + 20mm Vulcan Rotary Cannon (recoilGroup)
  addMesh(g, new THREE.CylinderGeometry(0.26, 0.3, 0.22, 16), m.armorDarkSlate, -0.14, 0.44, 0);
  addMesh(g, new THREE.BoxGeometry(0.38, 0.28, 0.42), m.armorSlate, -0.14, 0.66, 0);
  // Side ammo drum housing
  addMesh(g, new THREE.CylinderGeometry(0.14, 0.14, 0.34, 14), m.armorDarkSlate, -0.16, 0.58, 0.28);

  // White R2-D2 Phalanx Radar Dome
  addMesh(g, new THREE.CylinderGeometry(0.13, 0.14, 0.36, 16), m.whitePaint, -0.16, 0.96, 0);
  addMesh(g, new THREE.SphereGeometry(0.13, 16, 12), m.whitePaint, -0.16, 1.14, 0);
  addMesh(g, new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), m.armorSlate, -0.02, 0.72, -0.18);

  const recoilGroup = new THREE.Group();
  recoilGroup.position.set(0.04, 0.66, 0);
  recoilGroup.userData.baseX = 0.04;

  // M61A1 20mm Vulcan 6-barrel cluster shroud & muzzle clamp
  const shroud = addMesh(recoilGroup, new THREE.CylinderGeometry(0.06, 0.072, 0.62, 12), m.gunmetal, 0.28, 0.02, 0);
  shroud.rotation.z = -Math.PI / 2;
  addMesh(recoilGroup, new THREE.BoxGeometry(0.06, 0.13, 0.13), m.armorDarkSlate, 0.48, 0.02, 0);
  addMesh(recoilGroup, new THREE.BoxGeometry(0.05, 0.11, 0.11), m.steelLight, 0.58, 0.02, 0);

  g.add(recoilGroup);
  g.userData.recoilGroup = recoilGroup;
  return g;
}

function buildOshkoshJltv3D(m: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // Wide 4x4 off-road tactical tires
  addWheels(g, m, [-0.52, 0.54], 0.44, 0.21, 0.15);

  // Heavy V-Hull Armored Underbody + Bumpers
  addMesh(g, new THREE.BoxGeometry(1.66, 0.14, 0.76), m.armorDarkSlate, 0.0, 0.24, 0);
  addMesh(g, new THREE.BoxGeometry(0.1, 0.12, 0.86), m.gunmetal, 0.86, 0.28, 0);

  // Sloped Armored Hood + Grille + Headlights + Faction Stripe
  addMesh(g, new THREE.BoxGeometry(0.54, 0.28, 0.84), m.armorDesert, 0.56, 0.42, 0);
  addMesh(g, new THREE.BoxGeometry(0.04, 0.16, 0.64), m.armorDarkSlate, 0.83, 0.42, 0);
  for (const lz of [-0.32, 0.32]) {
    addMesh(g, new THREE.BoxGeometry(0.04, 0.08, 0.11), m.headlightGlow, 0.84, 0.44, lz);
  }
  addMesh(g, new THREE.BoxGeometry(0.5, 0.04, 0.86), m.factionAccent, 0.55, 0.57, 0);

  // Armored Crew Cabin + Split Windshield + Rear Utility Bed
  addMesh(g, new THREE.BoxGeometry(0.74, 0.42, 0.84), m.armorDesert, -0.02, 0.64, 0);
  const ws = addMesh(g, new THREE.BoxGeometry(0.07, 0.22, 0.72), m.canopyBlue, 0.34, 0.7, 0);
  ws.rotation.z = 0.22;
  addMesh(g, new THREE.BoxGeometry(0.46, 0.28, 0.78), m.armorDesertDark, -0.58, 0.46, 0);
  // Roof rack + spare wheel on rear slant
  addMesh(g, new THREE.BoxGeometry(0.68, 0.05, 0.78), m.armorDesertDark, -0.02, 0.86, 0);

  // Roof CROWS RWS Turret + 12.7mm M2 (recoilGroup)
  addMesh(g, new THREE.CylinderGeometry(0.16, 0.19, 0.1, 12), m.armorDarkSlate, 0.02, 0.92, 0);
  const recoilGroup = new THREE.Group();
  recoilGroup.position.set(0.02, 1.02, 0);
  recoilGroup.userData.baseX = 0.02;
  addMesh(recoilGroup, new THREE.BoxGeometry(0.28, 0.14, 0.24), m.armorDesert, 0, 0, 0);
  addMesh(recoilGroup, new THREE.BoxGeometry(0.14, 0.12, 0.1), m.canopyBlue, 0.08, 0.04, -0.14);
  const barrel = addMesh(recoilGroup, new THREE.CylinderGeometry(0.02, 0.028, 0.56, 10), m.gunmetal, 0.38, 0.01, 0);
  barrel.rotation.z = -Math.PI / 2;

  g.add(recoilGroup);
  g.userData.recoilGroup = recoilGroup;
  return g;
}

function buildHmmwvHumvee3D(m: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // 4x4 Humvee Tires
  addWheels(g, m, [-0.5, 0.5], 0.43, 0.18, 0.13);

  // Wide Low-Slung Chassis
  addMesh(g, new THREE.BoxGeometry(1.54, 0.11, 0.78), m.armorDarkSlate, 0, 0.21, 0);
  // Sloped Hood + Iconic Slatted Grille + Headlights + Faction Accent
  addMesh(g, new THREE.BoxGeometry(0.52, 0.22, 0.82), m.beigeBody, 0.5, 0.36, 0);
  addMesh(g, new THREE.BoxGeometry(0.04, 0.14, 0.62), m.armorDarkSlate, 0.76, 0.36, 0);
  for (const lz of [-0.31, 0.31]) {
    addMesh(g, new THREE.BoxGeometry(0.04, 0.07, 0.1), m.headlightGlow, 0.77, 0.37, lz);
  }
  addMesh(g, new THREE.BoxGeometry(0.46, 0.035, 0.84), m.factionAccent, 0.5, 0.48, 0);

  // Armored Cabin & Slantback Rear Hatch
  addMesh(g, new THREE.BoxGeometry(0.68, 0.36, 0.82), m.beigeBody, -0.06, 0.54, 0);
  const ws = addMesh(g, new THREE.BoxGeometry(0.06, 0.19, 0.7), m.canopyBlue, 0.26, 0.59, 0);
  ws.rotation.z = 0.24;
  const slant = addMesh(g, new THREE.BoxGeometry(0.44, 0.18, 0.76), m.armorDesertDark, -0.54, 0.46, 0);
  slant.rotation.z = -0.38;

  // Armored Gunner Shield & Turret Ring + 7.62mm M240B (recoilGroup)
  addMesh(g, new THREE.CylinderGeometry(0.18, 0.2, 0.09, 14), m.armorDesertDark, -0.02, 0.75, 0);
  addMesh(g, new THREE.BoxGeometry(0.06, 0.18, 0.28), m.beigeBody, 0.14, 0.82, 0);

  const recoilGroup = new THREE.Group();
  recoilGroup.position.set(0.02, 0.86, 0);
  recoilGroup.userData.baseX = 0.02;
  addMesh(recoilGroup, new THREE.BoxGeometry(0.22, 0.09, 0.09), m.gunmetal, 0.02, 0, 0);
  const barrel = addMesh(recoilGroup, new THREE.CylinderGeometry(0.016, 0.022, 0.48, 8), m.gunmetal, 0.32, 0.01, 0);
  barrel.rotation.z = -Math.PI / 2;
  // Twin rear comms whip antennas
  addMesh(g, new THREE.CylinderGeometry(0.008, 0.01, 0.48, 6), m.gunmetal, -0.7, 0.68, -0.34);
  addMesh(g, new THREE.CylinderGeometry(0.008, 0.01, 0.48, 6), m.gunmetal, -0.7, 0.68, 0.34);

  g.add(recoilGroup);
  g.userData.recoilGroup = recoilGroup;
  return g;
}

function buildHetDozer3D(m: SharedMaterials): THREE.Group {
  const g = new THREE.Group();

  // 8x8 M1070 HET Tractor front/rear wheels + Lowboy Trailer rear wheels
  addWheels(g, m, [0.84, 0.44, 0.22, -0.78, -0.96], 0.42, 0.15, 0.11);

  // Full Heavy Lowboy Trailer + Gooseneck Hitch + Tractor Frame
  addMesh(g, new THREE.BoxGeometry(1.98, 0.09, 0.76), m.armorDarkSlate, -0.04, 0.18, 0);
  addMesh(g, new THREE.BoxGeometry(1.16, 0.08, 0.86), m.armorDesertDark, -0.46, 0.24, 0);

  // M1070 HET Heavy Armored Cab + Hood + Headlights + Faction Accent
  addMesh(g, new THREE.BoxGeometry(0.32, 0.26, 0.78), m.armorDesert, 0.82, 0.36, 0);
  addMesh(g, new THREE.BoxGeometry(0.42, 0.44, 0.82), m.armorDesert, 0.52, 0.46, 0);
  addMesh(g, new THREE.BoxGeometry(0.05, 0.16, 0.68), m.canopyBlue, 0.72, 0.54, 0);
  for (const lz of [-0.28, 0.28]) {
    addMesh(g, new THREE.BoxGeometry(0.04, 0.07, 0.1), m.headlightGlow, 0.98, 0.32, lz);
  }
  addMesh(g, new THREE.BoxGeometry(0.4, 0.04, 0.84), m.factionAccent, 0.52, 0.69, 0);
  // Spare tire rack behind tractor cab
  const spare = addMesh(g, new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12), m.rubberTrack, 0.22, 0.38, 0);
  spare.rotation.z = Math.PI / 2;

  // Armored Caterpillar D9 Dozer Loaded on Lowboy Bed
  // D9 Twin Armored Track Assemblies
  for (const tz of [-0.28, 0.28]) {
    addMesh(g, new THREE.BoxGeometry(0.76, 0.18, 0.16), m.rubberTrack, -0.48, 0.36, tz);
  }
  // D9 Main Hull + Engine Hood + Slat-Armored Operator Cab
  addMesh(g, new THREE.BoxGeometry(0.68, 0.26, 0.46), m.armorDesert, -0.46, 0.48, 0);
  addMesh(g, new THREE.BoxGeometry(0.34, 0.34, 0.48), m.armorDesertDark, -0.62, 0.74, 0);
  addMesh(g, new THREE.BoxGeometry(0.28, 0.22, 0.5), m.canopyBlue, -0.62, 0.76, 0);
  // Heavy Curved Front Dozer Blade + Push Arms + Warning Amber Trim
  for (const az of [-0.32, 0.32]) {
    addMesh(g, new THREE.BoxGeometry(0.48, 0.06, 0.06), m.armorDesertDark, -0.22, 0.4, az);
  }
  const blade = addMesh(g, new THREE.BoxGeometry(0.12, 0.38, 0.86), m.armorDesert, -0.02, 0.46, 0);
  blade.rotation.z = -0.18;
  addMesh(g, new THREE.BoxGeometry(0.06, 0.07, 0.86), m.warningAmber, 0.03, 0.64, 0);

  return g;
}

export function buildVehicleUnit3D(actorId: string, m: SharedMaterials): THREE.Group | null {
  switch (actorId) {
    case 'technical_pickup':
      return buildTechnicalPickup3D(m);
    case 'patriot_sam':
      return buildPatriotSam3D(m);
    case 'himars_mlrs':
      return buildHimarsMlrs3D(m);
    case 'cram_phalanx':
      return buildCramPhalanx3D(m);
    case 'oshkosh_jltv':
      return buildOshkoshJltv3D(m);
    case 'hmmwv_humvee':
      return buildHmmwvHumvee3D(m);
    case 'het_dozer':
      return buildHetDozer3D(m);
    default:
      return null;
  }
}
