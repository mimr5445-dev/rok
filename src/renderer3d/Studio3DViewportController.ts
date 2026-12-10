import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { Faction } from '../core/types';
import {
  MaterialFinishPreset,
  ProceduralTextureBundle,
  applyMaterialFinishToMaterials,
  createProceduralTextureBundle
} from './scene3dProceduralAssets';
import {
  Built3DWorld,
  STUDIO_3D_SCENES,
  Studio3DSceneId,
  applyExplodeFactorToUnit,
  buildStudio3DWorld
} from './scene3dWorlds';
import { SharedMaterials, createPaletteForFaction, disposeObject3D } from './unit3dPalette';

export type Studio3DCameraPresetId = 'three_quarter' | 'closeup' | 'topdown' | 'low_horizon';
export type Studio3DLightingMood = 'daylight' | 'golden_hour' | 'night_ops';

export interface Studio3DConfigState {
  sceneId: Studio3DSceneId;
  focusActorId: string;
  faction: Faction;
  finish: MaterialFinishPreset;
  lightingMood: Studio3DLightingMood;
  explodeTarget: number;
  animPlaying: boolean;
  autoRotate: boolean;
}

export interface Studio3DCallbacks {
  onSelectActorInScene?: (actorId: string) => void;
  onContextLost?: (lost: boolean) => void;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _mouseNdc = new THREE.Vector2();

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

export class Studio3DViewportController {
  public readonly isSoftwareGl: boolean;
  private container: HTMLElement;
  private callbacks: Studio3DCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envTarget: THREE.WebGLRenderTarget;
  private textures: ProceduralTextureBundle;
  private materials: SharedMaterials;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private rectSoftbox: THREE.RectAreaLight | null = null;

  private world: Built3DWorld | null = null;
  private config: Studio3DConfigState;

  private raycaster = new THREE.Raycaster();
  private lastHoverRaycastMs = 0;

  private explodeCurrent = 0;
  private animClockSec = 0;
  private lastTickTimeMs = 0;

  private camTransitionActive = false;
  private camTargetPos = new THREE.Vector3(5.2, 3.3, 5.4);
  private camTargetLook = new THREE.Vector3(0, 0.55, 0);

  private rafId = 0;
  private timerId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialConfig: Studio3DConfigState,
    callbacks: Studio3DCallbacks = {}
  ) {
    this.container = container;
    this.config = { ...initialConfig };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(320, container.clientWidth || 960);
    const height = Math.max(240, container.clientHeight || 600);

    const renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      preserveDrawingBuffer: this.isSoftwareGl,
      powerPreference: 'high-performance'
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    // WebGL context loss safety listeners
    renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x091016);
    scene.fog = new THREE.FogExp2(0x091016, 0.022);
    this.scene = scene;

    // Mandatory RoomEnvironment IBL on every device
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    this.envTarget = pmrem.fromScene(envScene, 0.04);
    scene.environment = this.envTarget.texture;
    envScene.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.copy(this.camTargetPos);
    this.camera = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(this.camTargetLook);
    controls.enableDamping = !this.isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.9;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.autoRotate = !this.isSoftwareGl && this.config.autoRotate;
    controls.autoRotateSpeed = 1.35;
    this.controls = controls;

    controls.addEventListener('start', () => {
      // Cancel scripted camera transitions immediately when user drags
      this.camTransitionActive = false;
    });
    controls.addEventListener('change', () => {
      if (!this.needsContinuousLoop()) {
        this.requestRender();
      }
    });

    // Three-point studio rig (warm key + cool sky/ground hemi + cyan rim)
    this.hemiLight = new THREE.HemisphereLight(0xcbe4ff, 0x161b24, 0.85);
    scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 2.05);
    this.keyLight.position.set(6.5, 9.2, 5.4);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 32;
    this.keyLight.shadow.camera.left = -8.5;
    this.keyLight.shadow.camera.right = 8.5;
    this.keyLight.shadow.camera.top = 8.5;
    this.keyLight.shadow.camera.bottom = -8.5;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x63c7d6, 0.95);
    this.rimLight.position.set(-6.0, 4.2, -5.5);
    scene.add(this.rimLight);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xdbeafe, 2.6, 5.5, 2.5);
      softbox.position.set(0, 5.8, 3.2);
      softbox.lookAt(0, 0.5, 0);
      scene.add(softbox);
      this.rectSoftbox = softbox;
    }

    // Raycaster strictly targets layer 1 proxy hitboxes
    this.raycaster.layers.set(1);

    this.textures = createProceduralTextureBundle(renderer.capabilities.getMaxAnisotropy());
    this.materials = createPaletteForFaction(this.config.faction);
    applyMaterialFinishToMaterials(
      this.materials as unknown as Record<string, THREE.Material>,
      this.config.finish
    );

    this.rebuildWorld();
    this.applyLightingMood();
    this.setCameraPreset('three_quarter', true);

    if (!this.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    renderer.domElement.addEventListener('click', this.handleClick);
    window.addEventListener('resize', this.handleResize);

    this.lastTickTimeMs = performance.now();
    this.rafId = requestAnimationFrame(() => {
      if (this.disposed) return;
      this.rafId = 0;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      if (this.needsContinuousLoop()) {
        this.scheduleNextTick();
      }
    });
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.cancelScheduled();
    this.callbacks.onContextLost?.(true);
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextLost?.(false);
    this.requestRender();
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastHoverRaycastMs < 55) return;
    this.lastHoverRaycastMs = now;
    if (!this.world) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_mouseNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.world.root.children, true);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private handleClick = (e: MouseEvent): void => {
    if (!this.world) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_mouseNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.world.root.children, true);
    if (hits.length > 0) {
      const actorId = hits[0].object.userData.actorId as string | undefined;
      if (actorId) {
        this.callbacks.onSelectActorInScene?.(actorId);
      }
    }
  };

  public handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(320, this.container.clientWidth || window.innerWidth);
    const height = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.requestRender();
  };

  private needsContinuousLoop(): boolean {
    if (this.disposed) return false;
    const explodeActive = Math.abs(this.explodeCurrent - this.config.explodeTarget) > 0.002;
    const autoRotateActive = !this.isSoftwareGl && this.config.autoRotate;
    return (
      this.config.animPlaying ||
      this.camTransitionActive ||
      explodeActive ||
      autoRotateActive
    );
  }

  private cancelScheduled(): void {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.timerId) {
      window.clearTimeout(this.timerId);
      this.timerId = 0;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        this.timerId = 0;
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.timerId = window.setTimeout(poll, 16);
        } else {
          if (sync) gl.deleteSync(sync);
          this.timerId = window.setTimeout(() => {
            this.timerId = 0;
            cb();
          }, 140);
        }
      };
      this.timerId = window.setTimeout(poll, 16);
    } else {
      this.timerId = window.setTimeout(() => {
        this.timerId = 0;
        cb();
      }, 140);
    }
  }

  public requestRender(): void {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = 0;
      if (this.disposed) return;
      this.renderDirty = false;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty && !this.disposed) {
          this.requestRender();
        }
      };
      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  private scheduleNextTick(): void {
    if (this.disposed || this.rafId || this.timerId) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (this.disposed) return;
        this.rafId = requestAnimationFrame(this.tick);
      });
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    this.rafId = 0;
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.08, Math.max(0.001, (now - this.lastTickTimeMs) / 1000));
    this.lastTickTimeMs = now;

    if (this.config.animPlaying) {
      this.animClockSec += dt;
      this.stepSceneMotion(this.animClockSec, dt);
    }

    // Smooth exponential damping for Exploded-View layer inspection
    if (Math.abs(this.explodeCurrent - this.config.explodeTarget) > 0.001) {
      this.explodeCurrent = THREE.MathUtils.damp(
        this.explodeCurrent,
        this.config.explodeTarget,
        7.5,
        dt
      );
      if (Math.abs(this.explodeCurrent - this.config.explodeTarget) <= 0.001) {
        this.explodeCurrent = this.config.explodeTarget;
      }
      applyExplodeFactorToUnit(this.world?.heroUnitGroup ?? null, this.explodeCurrent);
    }

    // Smooth exponential damping for scripted camera presets
    if (this.camTransitionActive) {
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.camTargetPos.x,
        6.5,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.camTargetPos.y,
        6.5,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.camTargetPos.z,
        6.5,
        dt
      );
      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.camTargetLook.x,
        7.0,
        dt
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.camTargetLook.y,
        7.0,
        dt
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.camTargetLook.z,
        7.0,
        dt
      );

      if (
        this.camera.position.distanceTo(this.camTargetPos) < 0.03 &&
        this.controls.target.distanceTo(this.camTargetLook) < 0.02
      ) {
        this.camera.position.copy(this.camTargetPos);
        this.controls.target.copy(this.camTargetLook);
        this.camTransitionActive = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.needsContinuousLoop()) {
      this.scheduleNextTick();
    }
  };

  private stepSceneMotion(elapsed: number, dt: number): void {
    if (!this.world) return;
    if (this.world.oceanUniforms) {
      this.world.oceanUniforms.uTime.value = elapsed;
    }

    for (let i = 0; i < this.world.animatedParts.length; i++) {
      const part = this.world.animatedParts[i];
      if (part.kind === 'rotor') {
        part.object.rotation.y += dt * 7.5;
      } else if (part.kind === 'tailRotor') {
        part.object.rotation.z += dt * 9.5;
      } else if (part.kind === 'prop') {
        part.object.rotation.x += dt * 13.0;
      } else if (part.kind === 'radar') {
        part.object.rotation.y += dt * 1.45;
      } else if (part.kind === 'turntable') {
        if (this.config.autoRotate) {
          part.object.rotation.y += dt * 0.32;
        }
      } else if (part.kind === 'recoil') {
        const baseX =
          typeof part.object.userData.baseX === 'number'
            ? (part.object.userData.baseX as number)
            : 0;
        const pulse = Math.max(0, Math.sin(elapsed * 4.2));
        part.object.position.x = baseX - (pulse > 0.92 ? 0.07 : 0);
      } else if (part.kind === 'droneOrbit') {
        const angle = elapsed * 0.42;
        part.object.position.x = Math.cos(angle) * 2.8;
        part.object.position.z = Math.sin(angle) * 2.1;
        part.object.position.y = (part.baseY ?? 2.2) + Math.sin(elapsed * 1.7) * 0.14;
        part.object.rotation.y = -angle - Math.PI / 2;
        part.object.rotation.x = 0.16;
      }
    }
  }

  private applyLightingMood(): void {
    const sceneMeta =
      STUDIO_3D_SCENES.find((s) => s.id === this.config.sceneId) ?? STUDIO_3D_SCENES[0];
    const mood = this.config.lightingMood;

    if (mood === 'daylight') {
      const sky = sceneMeta.id === 'desert_outpost' ? 0x1b232b : sceneMeta.skyHex;
      (this.scene.background as THREE.Color).setHex(sky);
      this.scene.fog = new THREE.FogExp2(sky, sceneMeta.fogDensity);
      this.hemiLight.color.setHex(0xdbeafe);
      this.hemiLight.groundColor.setHex(0x1f2937);
      this.hemiLight.intensity = 0.92;
      this.keyLight.color.setHex(0xfff4e0);
      this.keyLight.intensity = 2.05;
      this.keyLight.position.set(6.5, 9.2, 5.4);
      this.rimLight.color.setHex(0x63c7d6);
      this.rimLight.intensity = 0.95;
      if (this.rectSoftbox) this.rectSoftbox.intensity = 2.6;
    } else if (mood === 'golden_hour') {
      const sky = 0x1a1310;
      (this.scene.background as THREE.Color).setHex(sky);
      this.scene.fog = new THREE.FogExp2(sky, sceneMeta.fogDensity * 1.05);
      this.hemiLight.color.setHex(0xfde68a);
      this.hemiLight.groundColor.setHex(0x1c1411);
      this.hemiLight.intensity = 0.72;
      this.keyLight.color.setHex(0xfdba74);
      this.keyLight.intensity = 2.45;
      this.keyLight.position.set(9.2, 4.4, 3.8);
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 1.05;
      if (this.rectSoftbox) this.rectSoftbox.intensity = 1.9;
    } else {
      const sky = 0x050910;
      (this.scene.background as THREE.Color).setHex(sky);
      this.scene.fog = new THREE.FogExp2(sky, sceneMeta.fogDensity * 1.15);
      this.hemiLight.color.setHex(0x64748b);
      this.hemiLight.groundColor.setHex(0x060b12);
      this.hemiLight.intensity = 0.56;
      this.keyLight.color.setHex(0x93c5fd);
      this.keyLight.intensity = 1.45;
      this.keyLight.position.set(4.5, 8.0, 5.0);
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 1.55;
      if (this.rectSoftbox) this.rectSoftbox.intensity = 1.5;
    }
  }

  private rebuildWorld(): void {
    if (this.world) {
      this.scene.remove(this.world.root);
      disposeObject3D(this.world.root);
      this.world.dispose();
      this.world = null;
    }

    this.world = buildStudio3DWorld({
      sceneId: this.config.sceneId,
      focusActorId: this.config.focusActorId,
      faction: this.config.faction,
      materials: this.materials,
      textures: this.textures,
      isSoftwareGl: this.isSoftwareGl
    });
    this.scene.add(this.world.root);
    applyExplodeFactorToUnit(this.world.heroUnitGroup, this.explodeCurrent);
  }

  public updateConfig(next: Partial<Studio3DConfigState>): void {
    const prev = this.config;
    this.config = { ...this.config, ...next };

    const factionChanged = prev.faction !== this.config.faction;
    const finishChanged = prev.finish !== this.config.finish;
    const sceneChanged = prev.sceneId !== this.config.sceneId;
    const actorChanged = prev.focusActorId !== this.config.focusActorId;
    const moodChanged = prev.lightingMood !== this.config.lightingMood;

    if (factionChanged) {
      const oldPal = this.materials;
      this.materials = createPaletteForFaction(this.config.faction);
      applyMaterialFinishToMaterials(
        this.materials as unknown as Record<string, THREE.Material>,
        this.config.finish
      );
      this.rebuildWorld();
      for (const mat of Object.values(oldPal)) {
        (mat as THREE.Material).dispose();
      }
    } else {
      if (finishChanged) {
        applyMaterialFinishToMaterials(
          this.materials as unknown as Record<string, THREE.Material>,
          this.config.finish
        );
      }
      if (sceneChanged || actorChanged) {
        this.rebuildWorld();
      }
    }

    if (moodChanged || sceneChanged) {
      this.applyLightingMood();
    }

    if (sceneChanged || actorChanged) {
      // Snap on software WebGL or smoothly transition on hardware GPU
      this.setCameraPreset('three_quarter', this.isSoftwareGl);
    }

    this.controls.autoRotate = !this.isSoftwareGl && this.config.autoRotate;
    this.ensureLoopOrRender(
      factionChanged || finishChanged || sceneChanged || actorChanged || moodChanged
    );
  }

  public setCameraPreset(preset: Studio3DCameraPresetId, immediate = false): void {
    const hero = this.world?.heroUnitGroup;
    if (hero) {
      hero.getWorldPosition(_vec3A);
      _vec3A.y += 0.45;
    } else {
      _vec3A.set(0, 0.55, 0);
    }

    const isShowcase = this.config.sceneId === 'showcase';
    const isCarrier = this.config.focusActorId === 'nimitz_carrier' || this.config.sceneId === 'naval_strait';
    const distScale = isShowcase ? 0.85 : isCarrier ? 1.45 : 1.15;

    if (preset === 'three_quarter') {
      _vec3B.set(4.1 * distScale, 2.55 * distScale, 4.4 * distScale);
    } else if (preset === 'closeup') {
      _vec3B.set(2.3 * distScale, 1.35 * distScale, 2.5 * distScale);
    } else if (preset === 'topdown') {
      _vec3B.set(0.2, 6.8 * distScale, 2.1 * distScale);
    } else {
      // low_horizon
      _vec3B.set(4.5 * distScale, 0.92 * distScale, 3.3 * distScale);
    }

    this.camTargetLook.copy(_vec3A);
    this.camTargetPos.copy(_vec3A).add(_vec3B);

    if (immediate) {
      this.camera.position.copy(this.camTargetPos);
      this.controls.target.copy(this.camTargetLook);
      this.camTransitionActive = false;
      this.controls.update();
    } else {
      this.camTransitionActive = true;
    }
    this.ensureLoopOrRender();
  }

  private ensureLoopOrRender(forceImmediate = false): void {
    if (forceImmediate) {
      this.cancelScheduled();
      this.renderBusy = false;
      this.lastTickTimeMs = performance.now();
      this.rafId = requestAnimationFrame(this.tick);
      return;
    }
    if (this.needsContinuousLoop()) {
      if (!this.rafId && !this.timerId) {
        this.lastTickTimeMs = performance.now();
        this.scheduleNextTick();
      }
    } else {
      this.requestRender();
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelScheduled();

    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('click', this.handleClick);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.dispose();
    if (this.world) {
      this.scene.remove(this.world.root);
      disposeObject3D(this.world.root);
      this.world.dispose();
      this.world = null;
    }
    this.textures.dispose();
    for (const mat of Object.values(this.materials)) {
      (mat as THREE.Material).dispose();
    }
    this.envTarget.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
