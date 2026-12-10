import * as THREE from 'three';

export type MaterialFinishPreset = 'tactical' | 'brushed_steel' | 'desert_camo' | 'night_ops';

export interface ProceduralTextureBundle {
  turntableColor: THREE.CanvasTexture;
  apronColor: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  sandColor: THREE.CanvasTexture;
  roadColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function createProceduralTextureBundle(maxAnisotropy: number): ProceduralTextureBundle {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Brushed metal & calibrated radar dial turntable texture
  const [ttCanvas, ttCtx] = makeCanvas(512, 512);
  if (ttCtx) {
    const cx = 256;
    const cy = 256;
    const grad = ttCtx.createRadialGradient(cx, cy, 18, cx, cy, 252);
    grad.addColorStop(0, '#18242b');
    grad.addColorStop(0.55, '#111a20');
    grad.addColorStop(0.94, '#0c1318');
    grad.addColorStop(1, '#080c10');
    ttCtx.fillStyle = grad;
    ttCtx.fillRect(0, 0, 512, 512);

    // Subtle concentric brushed grooves
    for (let r = 24; r <= 244; r += 6) {
      ttCtx.beginPath();
      ttCtx.arc(cx, cy, r, 0, Math.PI * 2);
      ttCtx.strokeStyle = r % 36 === 0 ? 'rgba(99, 199, 214, 0.24)' : 'rgba(148, 168, 176, 0.08)';
      ttCtx.lineWidth = r % 72 === 0 ? 1.8 : 1;
      ttCtx.stroke();
    }

    // Crisp degree ticks along outer perimeter
    for (let deg = 0; deg < 360; deg += 5) {
      const rad = (deg * Math.PI) / 180;
      const major = deg % 30 === 0;
      const mid = deg % 15 === 0;
      const rOuter = 242;
      const rInner = major ? 222 : mid ? 230 : 235;
      ttCtx.beginPath();
      ttCtx.moveTo(cx + Math.cos(rad) * rInner, cy + Math.sin(rad) * rInner);
      ttCtx.lineTo(cx + Math.cos(rad) * rOuter, cy + Math.sin(rad) * rOuter);
      ttCtx.strokeStyle = major ? 'rgba(99, 199, 214, 0.78)' : 'rgba(148, 168, 176, 0.35)';
      ttCtx.lineWidth = major ? 2.2 : 1;
      ttCtx.stroke();
    }

    // Cardinal crosshairs
    ttCtx.strokeStyle = 'rgba(99, 199, 214, 0.2)';
    ttCtx.lineWidth = 1.5;
    ttCtx.beginPath();
    ttCtx.moveTo(cx - 210, cy);
    ttCtx.lineTo(cx + 210, cy);
    ttCtx.moveTo(cx, cy - 210);
    ttCtx.lineTo(cx, cy + 210);
    ttCtx.stroke();
  }
  const turntableColor = new THREE.CanvasTexture(ttCanvas);
  turntableColor.colorSpace = THREE.SRGBColorSpace;
  turntableColor.anisotropy = aniso;

  // 2. Concrete launch apron / helipad markings
  const [apCanvas, apCtx] = makeCanvas(512, 512);
  if (apCtx) {
    apCtx.fillStyle = '#36414b';
    apCtx.fillRect(0, 0, 512, 512);
    // Tile slab joints
    apCtx.strokeStyle = 'rgba(15, 23, 32, 0.45)';
    apCtx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      apCtx.beginPath();
      apCtx.moveTo(i, 0);
      apCtx.lineTo(i, 512);
      apCtx.stroke();
      apCtx.beginPath();
      apCtx.moveTo(0, i);
      apCtx.lineTo(512, i);
      apCtx.stroke();
    }
    // Subtle weathering grain
    for (let i = 0; i < 900; i++) {
      const gx = (i * 73) % 512;
      const gy = (i * 139) % 512;
      apCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      apCtx.fillRect(gx, gy, 4, 4);
    }
    // Yellow tactical apron ring & H emblem
    apCtx.strokeStyle = '#eab308';
    apCtx.lineWidth = 12;
    apCtx.beginPath();
    apCtx.arc(256, 256, 176, 0, Math.PI * 2);
    apCtx.stroke();

    apCtx.fillStyle = 'rgba(234, 179, 8, 0.85)';
    apCtx.fillRect(190, 176, 22, 160);
    apCtx.fillRect(300, 176, 22, 160);
    apCtx.fillRect(190, 245, 132, 22);
  }
  const apronColor = new THREE.CanvasTexture(apCanvas);
  apronColor.colorSpace = THREE.SRGBColorSpace;
  apronColor.anisotropy = aniso;

  // 3. Desert sandstone ripple color & linear bump map
  const [sdCanvas, sdCtx] = makeCanvas(512, 512);
  const [sbCanvas, sbCtx] = makeCanvas(512, 512);
  if (sdCtx && sbCtx) {
    sdCtx.fillStyle = '#9e845b';
    sdCtx.fillRect(0, 0, 512, 512);
    sbCtx.fillStyle = '#808080';
    sbCtx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 2) {
      const wave = Math.sin(y * 0.085) * 0.5 + Math.cos(y * 0.032) * 0.5;
      const shade = Math.round(wave * 14);
      sdCtx.fillStyle = `rgb(${156 + shade}, ${130 + shade}, ${88 + Math.round(shade * 0.7)})`;
      sdCtx.fillRect(0, y, 512, 2);
      const bVal = Math.max(0, Math.min(255, 128 + Math.round(wave * 58)));
      sbCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      sbCtx.fillRect(0, y, 512, 2);
    }
    for (let i = 0; i < 1600; i++) {
      const px = (i * 97) % 512;
      const py = (i * 193) % 512;
      sdCtx.fillStyle = i % 3 === 0 ? 'rgba(62,48,28,0.16)' : 'rgba(232,209,165,0.12)';
      sdCtx.fillRect(px, py, 3, 2);
    }
  }
  const sandColor = new THREE.CanvasTexture(sdCanvas);
  sandColor.colorSpace = THREE.SRGBColorSpace;
  sandColor.wrapS = THREE.RepeatWrapping;
  sandColor.wrapT = THREE.RepeatWrapping;
  sandColor.repeat.set(4, 4);
  sandColor.anisotropy = aniso;

  const sandBump = new THREE.CanvasTexture(sbCanvas);
  // Data maps stay in linear space (NoColorSpace)
  sandBump.wrapS = THREE.RepeatWrapping;
  sandBump.wrapT = THREE.RepeatWrapping;
  sandBump.repeat.set(4, 4);
  sandBump.anisotropy = aniso;

  // 4. Asphalt tactical convoy highway texture
  const [rdCanvas, rdCtx] = makeCanvas(512, 256);
  if (rdCtx) {
    rdCtx.fillStyle = '#1f2933';
    rdCtx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 1200; i++) {
      const x = (i * 61) % 512;
      const y = (i * 113) % 256;
      rdCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.07)';
      rdCtx.fillRect(x, y, 2, 2);
    }
    // Edge shoulders
    rdCtx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    rdCtx.fillRect(0, 14, 512, 6);
    rdCtx.fillRect(0, 236, 512, 6);
    // Dashed center line
    rdCtx.fillStyle = 'rgba(234, 179, 8, 0.85)';
    for (let x = 16; x < 512; x += 64) {
      rdCtx.fillRect(x, 124, 34, 8);
    }
  }
  const roadColor = new THREE.CanvasTexture(rdCanvas);
  roadColor.colorSpace = THREE.SRGBColorSpace;
  roadColor.wrapS = THREE.RepeatWrapping;
  roadColor.wrapT = THREE.ClampToEdgeWrapping;
  roadColor.repeat.set(5, 1);
  roadColor.anisotropy = aniso;

  // 5. Soft radial contact shadow sprite
  const [csCanvas, csCtx] = makeCanvas(256, 256);
  if (csCtx) {
    const rg = csCtx.createRadialGradient(128, 128, 12, 128, 128, 122);
    rg.addColorStop(0, 'rgba(3, 6, 10, 0.82)');
    rg.addColorStop(0.55, 'rgba(3, 6, 10, 0.42)');
    rg.addColorStop(1, 'rgba(3, 6, 10, 0)');
    csCtx.fillStyle = rg;
    csCtx.fillRect(0, 0, 256, 256);
  }
  const contactShadow = new THREE.CanvasTexture(csCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  return {
    turntableColor,
    apronColor,
    sandBump,
    sandColor,
    roadColor,
    contactShadow,
    dispose: () => {
      turntableColor.dispose();
      apronColor.dispose();
      sandBump.dispose();
      sandColor.dispose();
      roadColor.dispose();
      contactShadow.dispose();
    }
  };
}

export function createContactShadowMesh(
  contactShadowTex: THREE.Texture,
  radiusX = 1.45,
  radiusZ = 1.15
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.015;
  return mesh;
}

export function createOceanWaveMaterial(isSoftwareGl: boolean): {
  material: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  uniforms: { uTime: { value: number } };
} {
  const uniforms = { uTime: { value: 0 } };
  const material = isSoftwareGl
    ? new THREE.MeshStandardMaterial({
        color: 0x072638,
        roughness: 0.26,
        metalness: 0.24,
        envMapIntensity: 0.42
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x072638,
        roughness: 0.28,
        metalness: 0.14,
        clearcoat: 0.42,
        clearcoatRoughness: 0.24,
        ior: 1.333,
        reflectivity: 0.68,
        envMapIntensity: 0.55
      });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         varying float vWaveCrest;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float w1 = sin(transformed.x * 0.65 + uTime * 1.4) * 0.085;
         float w2 = cos(transformed.z * 0.85 - uTime * 1.1) * 0.065;
         float w3 = sin((transformed.x + transformed.z) * 1.35 + uTime * 2.1) * 0.032;
         transformed.y += w1 + w2 + w3;
         vWaveCrest = clamp((w1 + w2 + w3 + 0.12) * 2.4, 0.0, 1.0);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying float vWaveCrest;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 deepCol = vec3(0.015, 0.075, 0.145);
         vec3 crestCol = vec3(0.06, 0.25, 0.36);
         diffuseColor.rgb = mix(deepCol, crestCol, vWaveCrest * 0.78);`
      );
  };
  material.customProgramCacheKey = () => 'studio-ocean-wave-v1';

  return { material, uniforms };
}

export function buildProceduralRadarOutpostTower(accentColorHex: number): {
  group: THREE.Group;
  dishPivot: THREE.Object3D;
} {
  const g = new THREE.Group();

  const padMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86, metalness: 0.08 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.34, metalness: 0.72 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.55 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: accentColorHex,
    emissive: accentColorHex,
    emissiveIntensity: 1.1,
    roughness: 0.2,
    metalness: 0.2
  });

  // 1. Foundation concrete plinth (grounded at y = 0)
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.18, 8), padMat);
  pad.position.y = 0.09;
  pad.castShadow = true;
  pad.receiveShadow = true;
  g.add(pad);

  // 2. Four steel lattice legs
  for (const [lx, lz] of [
    [-0.42, -0.42],
    [0.42, -0.42],
    [-0.42, 0.42],
    [0.42, 0.42]
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 2.25, 8), darkSteelMat);
    leg.position.set(lx * 0.78, 1.25, lz * 0.78);
    leg.rotation.z = lx > 0 ? 0.14 : -0.14;
    leg.rotation.x = lz > 0 ? -0.14 : 0.14;
    leg.castShadow = true;
    g.add(leg);
  }

  // 3. Control shelter cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.46, 0.76), steelMat);
  cabin.position.y = 2.48;
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  g.add(cabin);

  // 4. Rotating radar pedestal + dish array
  const dishPivot = new THREE.Group();
  dishPivot.position.y = 2.86;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.32, 12), darkSteelMat);
  dishPivot.add(mast);

  const dishBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.12), steelMat);
  dishBar.position.y = 0.24;
  dishBar.castShadow = true;
  dishPivot.add(dishBar);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), beaconMat);
  beacon.position.y = 0.42;
  dishPivot.add(beacon);

  g.add(dishPivot);
  return { group: g, dishPivot };
}

export function buildProceduralBoulderInstancedMesh(
  count: number,
  placements: Array<{ x: number; y: number; z: number; scale: number; rotY: number }>,
  tintBase = 0x6b604e
): THREE.InstancedMesh {
  const geo = new THREE.DodecahedronGeometry(0.55, 1);
  // Subtle non-uniform organic flatten so rocks sit firmly
  geo.scale(1.18, 0.74, 0.96);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const baseCol = new THREE.Color(tintBase);
  const instCol = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y + 0.18 * p.scale, p.z);
    dummy.rotation.set((i % 5) * 0.14, p.rotY, ((i + 2) % 3) * 0.11);
    const sx = p.scale * (0.9 + ((i * 7) % 10) * 0.022);
    const sy = p.scale * (0.85 + ((i * 3) % 10) * 0.025);
    const sz = p.scale * (0.92 + ((i * 5) % 10) * 0.02);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    const lightnessDelta = (((i * 13) % 11) - 5) * 0.018;
    instCol.copy(baseCol).offsetHSL(0, 0, lightnessDelta);
    mesh.setColorAt(i, instCol);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function applyMaterialFinishToMaterials(
  materials: Record<string, THREE.Material>,
  finish: MaterialFinishPreset
): void {
  Object.entries(materials).forEach(([key, mat]) => {
    const std = mat as THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    if (!std || typeof std.roughness !== 'number') return;
    if (key === 'factionAccent' || key === 'factionBeacon' || key === 'afterburnerGlow' || key === 'headlightGlow') {
      return;
    }

    if (typeof std.userData.baseRoughness !== 'number') {
      std.userData.baseRoughness = std.roughness;
      std.userData.baseMetalness = std.metalness;
      std.userData.baseColorHex = std.color.getHex();
    }

    const baseR = std.userData.baseRoughness as number;
    const baseM = std.userData.baseMetalness as number;
    const baseHex = std.userData.baseColorHex as number;

    if (finish === 'tactical') {
      std.roughness = baseR;
      std.metalness = baseM;
      std.color.setHex(baseHex);
      if ('anisotropy' in std) (std as THREE.MeshPhysicalMaterial).anisotropy = 0.25;
    } else if (finish === 'brushed_steel') {
      const isTire = key === 'rubberTrack' || key === 'skinTone' || key === 'clothSand';
      std.roughness = isTire ? baseR : Math.max(0.14, baseR * 0.42);
      std.metalness = isTire ? baseM : Math.min(0.94, Math.max(0.68, baseM + 0.42));
      std.color.setHex(baseHex).lerp(new THREE.Color(0xcbd5e1), isTire ? 0.08 : 0.35);
      if ('anisotropy' in std) (std as THREE.MeshPhysicalMaterial).anisotropy = 0.8;
    } else if (finish === 'desert_camo') {
      const isGlassOrTire = key === 'rubberTrack' || key.startsWith('canopy');
      std.roughness = isGlassOrTire ? baseR : Math.min(0.86, baseR + 0.14);
      std.metalness = isGlassOrTire ? baseM : Math.max(0.06, baseM * 0.45);
      std.color.setHex(baseHex).lerp(new THREE.Color(0xc7a978), isGlassOrTire ? 0 : 0.55);
    } else if (finish === 'night_ops') {
      const isGlassOrTire = key === 'rubberTrack' || key.startsWith('canopy');
      std.roughness = isGlassOrTire ? baseR : Math.max(0.28, baseR * 0.72);
      std.metalness = isGlassOrTire ? baseM : Math.min(0.75, baseM + 0.18);
      std.color.setHex(baseHex).lerp(new THREE.Color(0x16202a), isGlassOrTire ? 0 : 0.62);
    }
    std.needsUpdate = true;
  });
}
