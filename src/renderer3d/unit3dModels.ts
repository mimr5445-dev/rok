import * as THREE from 'three';
import { buildAirUnit3D } from './models/air3d';
import { buildInfantryUnit3D } from './models/infantry3d';
import { buildNavalUnit3D } from './models/naval3d';
import { buildVehicleUnit3D } from './models/vehicle3d';
import { SharedMaterials } from './unit3dPalette';

export const SUPPORTED_3D_ACTOR_IDS = new Set<string>([
  'yemeni_combatant',
  'technical_pickup',
  'patriot_sam',
  'himars_mlrs',
  'cram_phalanx',
  'oshkosh_jltv',
  'hmmwv_humvee',
  'het_dozer',
  'nimitz_carrier',
  'vulcan_drone'
]);

export function hasUnit3DModel(actorId: string): boolean {
  return SUPPORTED_3D_ACTOR_IDS.has(actorId);
}

export function buildUnit3DModel(actorId: string, materials: SharedMaterials): THREE.Group | null {
  return (
    buildInfantryUnit3D(actorId, materials) ??
    buildVehicleUnit3D(actorId, materials) ??
    buildNavalUnit3D(actorId, materials) ??
    buildAirUnit3D(actorId, materials)
  );
}
