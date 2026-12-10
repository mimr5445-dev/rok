import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Texture } from 'pixi.js';
import { Faction, UnitKind } from '../core/types';
import { buildUnit3DModel, hasUnit3DModel } from './unit3dModels';
import { SharedMaterials, createPaletteForFaction, disposeObject3D } from './unit3dPalette';
import {
  Unit3DRenderKeyParams,
  computeUnit3DCameraPitchDeg,
  decodeQuantizedPose,
  quantizeUnit3DRenderKey
} from './unit3dPose';

export const UNIT_3D_TEX_SIZE = 224;
const THUMB_3D_SIZE = 104;
const MAX_TEX_CACHE = 260;

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') as WebGL2RenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ThreeUnit3DStudio {
  public readonly isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private yawGroup = new THREE.Group();
  private poseGroup = new THREE.Group();
  private palettes = new Map<Faction, SharedMaterials>();
  private modelCache = new Map<string, THREE.Group>();
  private texCache = new Map<string, Texture>();
  private thumbCache = new Map<string, string>();
  private activeModel: THREE.Group | null = null;
  private rendersThisFrame = 0;
  private initialized = false;
  private failed = false;

  constructor() {
    this.isSoftwareGl = detectSoftwareWebGL();
  }

  private ensureInit(): boolean {
    if (this.initialized) return !this.failed;
    this.initialized = true;
    if (typeof document === 'undefined') {
      this.failed = true;
      return false;
    }
    try {
      const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;
      renderer.setPixelRatio(1);
      renderer.setSize(UNIT_3D_TEX_SIZE, UNIT_3D_TEX_SIZE, false);
      renderer.setClearColor(0x000000, 0);
      renderer.shadowMap.enabled = !this.isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new RoomEnvironment();
      const envRt = pmrem.fromScene(envScene, 0.04);
      scene.environment = envRt.texture;
      envScene.dispose();
      pmrem.dispose();

      // Balanced warm key + deep cool ground bounce + crisp cyan rim light
      const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.82);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff1db, 1.75);
      keyLight.position.set(3.6, 5.4, 2.8);
      keyLight.castShadow = !this.isSoftwareGl;
      keyLight.shadow.mapSize.set(256, 256);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      keyLight.shadow.camera.left = -2;
      keyLight.shadow.camera.right = 2;
      keyLight.shadow.camera.top = 2;
      keyLight.shadow.camera.bottom = -2;
      keyLight.shadow.bias = -0.0005;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.9);
      rimLight.position.set(-3.4, 2.2, -3.6);
      scene.add(rimLight);

      this.yawGroup.add(this.poseGroup);
      scene.add(this.yawGroup);

      const camera = new THREE.PerspectiveCamera(32, 1, 0.2, 30);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
      this.envTarget = envRt;
      return true;
    } catch {
      this.failed = true;
      return false;
    }
  }

  public isAvailable(): boolean {
    return this.ensureInit();
  }

  public hasModel(actorId: string): boolean {
    return hasUnit3DModel(actorId) && this.ensureInit();
  }

  public beginFrame(): void {
    this.rendersThisFrame = 0;
  }

  private getMaterials(faction: Faction): SharedMaterials {
    let pal = this.palettes.get(faction);
    if (!pal) {
      pal = createPaletteForFaction(faction);
      this.palettes.set(faction, pal);
    }
    return pal;
  }

  private getModel(actorId: string, faction: Faction): THREE.Group | null {
    const key = `${actorId}|${faction}`;
    let model = this.modelCache.get(key);
    if (!model) {
      const built = buildUnit3DModel(actorId, this.getMaterials(faction));
      if (!built) return null;
      model = built;
      this.modelCache.set(key, model);
    }
    return model;
  }

  private drawPoseToGlCanvas(
    actorId: string,
    faction: Faction,
    yawRad: number,
    pitchDeg: number,
    bankRad: number,
    animRad: number,
    sizePx: number,
    nosePitchRad = 0,
    recoilStep = 0
  ): HTMLCanvasElement | null {
    if (!this.ensureInit() || !this.renderer || !this.scene || !this.camera) return null;
    const model = this.getModel(actorId, faction);
    if (!model) return null;

    if (this.activeModel && this.activeModel !== model) {
      this.poseGroup.remove(this.activeModel);
    }
    if (this.activeModel !== model) {
      this.poseGroup.add(model);
      this.activeModel = model;
    }

    // Apply yaw around world Y, banking around +X, and nose pitch around Z (positive pitchRad tilts +X nose downward)
    this.yawGroup.rotation.set(0, -yawRad, 0);
    this.poseGroup.rotation.set(bankRad * 0.85, 0, -nosePitchRad);

    // Animate UAV pusher prop / radar dish / weapon recoil
    const rotorGroup = model.userData.rotorGroup as THREE.Object3D | undefined;
    if (rotorGroup) rotorGroup.rotation.y = animRad;
    const tailRotor = model.userData.tailRotorGroup as THREE.Object3D | undefined;
    if (tailRotor) tailRotor.rotation.z = animRad * 1.4;
    const propGroup = model.userData.propGroup as THREE.Object3D | undefined;
    if (propGroup) propGroup.rotation.x = animRad * 1.5;
    const radarDish = model.userData.radarDishGroup as THREE.Object3D | undefined;
    if (radarDish) radarDish.rotation.y = animRad * 0.5;
    const recoilGroup = model.userData.recoilGroup as THREE.Object3D | undefined;
    if (recoilGroup) {
      const baseX = typeof recoilGroup.userData.baseX === 'number' ? (recoilGroup.userData.baseX as number) : 0;
      recoilGroup.position.x = baseX - (recoilStep / 3) * 0.1;
    }

    // Position 3D camera at orbital pitch above ground looking at model center
    const pitchRad = (pitchDeg * Math.PI) / 180;
    const camDist = 3.75;
    this.camera.position.set(0, Math.sin(pitchRad) * camDist + 0.16, Math.cos(pitchRad) * camDist);
    this.camera.lookAt(0, 0.18, 0);

    if (this.renderer.domElement.width !== sizePx || this.renderer.domElement.height !== sizePx) {
      this.renderer.setSize(sizePx, sizePx, false);
    }
    this.renderer.render(this.scene, this.camera);
    this.rendersThisFrame++;
    return this.renderer.domElement;
  }

  public getUnitTexture(params: Unit3DRenderKeyParams, allowFreshRender = true): Texture | null {
    if (!this.hasModel(params.actorId)) return null;
    const key = quantizeUnit3DRenderKey(params);
    const cached = this.texCache.get(key);
    if (cached) {
      // Refresh LRU position
      this.texCache.delete(key);
      this.texCache.set(key, cached);
      return cached;
    }

    const maxBudget = this.isSoftwareGl ? 3 : 24;
    if (!allowFreshRender || this.rendersThisFrame >= maxBudget) {
      return null;
    }

    const pose = decodeQuantizedPose(params);
    const glCanvas = this.drawPoseToGlCanvas(
      params.actorId,
      params.faction,
      pose.yawRad,
      pose.pitchDeg,
      pose.bankRad,
      pose.animRad,
      UNIT_3D_TEX_SIZE,
      pose.pitchRad,
      pose.recoilStep
    );
    if (!glCanvas) return null;

    const copyCanvas = document.createElement('canvas');
    copyCanvas.width = UNIT_3D_TEX_SIZE;
    copyCanvas.height = UNIT_3D_TEX_SIZE;
    const ctx = copyCanvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(glCanvas, 0, 0, UNIT_3D_TEX_SIZE, UNIT_3D_TEX_SIZE);
    }
    const tex = Texture.from(copyCanvas);

    if (this.texCache.size >= MAX_TEX_CACHE) {
      const oldestKey = this.texCache.keys().next().value;
      if (oldestKey !== undefined) {
        const oldTex = this.texCache.get(oldestKey);
        this.texCache.delete(oldestKey);
        if (oldTex && oldTex !== Texture.EMPTY) {
          oldTex.destroy(true);
        }
      }
    }
    this.texCache.set(key, tex);
    return tex;
  }

  public renderThumbnailDataUrl(actorId: string, faction: Faction, kind: UnitKind = 'vehicle'): string | null {
    if (!this.hasModel(actorId)) return null;
    const key = `${actorId}|${faction}`;
    const existing = this.thumbCache.get(key);
    if (existing) return existing;

    const glCanvas = this.drawPoseToGlCanvas(
      actorId,
      faction,
      -0.62,
      computeUnit3DCameraPitchDeg(24, kind),
      kind === 'air' ? 0.14 : 0,
      0.35,
      THUMB_3D_SIZE
    );
    if (!glCanvas) return null;

    const url = glCanvas.toDataURL('image/png');
    this.thumbCache.set(key, url);
    return url;
  }

  public dispose(): void {
    for (const tex of this.texCache.values()) {
      if (tex !== Texture.EMPTY) tex.destroy(true);
    }
    this.texCache.clear();
    this.thumbCache.clear();
    for (const model of this.modelCache.values()) {
      disposeObject3D(model);
    }
    this.modelCache.clear();
    for (const pal of this.palettes.values()) {
      for (const mat of Object.values(pal)) {
        (mat as THREE.Material).dispose();
      }
    }
    this.palettes.clear();
    this.envTarget?.dispose();
    this.envTarget = null;
    this.renderer?.dispose();
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.activeModel = null;
  }
}

let sharedStudioInstance: ThreeUnit3DStudio | null = null;

export function getSharedUnit3DStudio(): ThreeUnit3DStudio {
  if (!sharedStudioInstance) {
    sharedStudioInstance = new ThreeUnit3DStudio();
  }
  return sharedStudioInstance;
}
