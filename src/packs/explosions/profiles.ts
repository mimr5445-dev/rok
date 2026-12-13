import { ExplosionProfileId } from '../../core/types';
import explosionProfilesJson from '../../../content/config/explosion_profiles.json';

/**
 * بروفايلات الانفجارات.
 * لتعديل شكل/قوة/ألوان أي انفجار: عدّل
 *   content/config/explosion_profiles.json
 */

export interface ExplosionProfileDef {
  id: ExplosionProfileId;
  label: string;
  kind: 'ballistic_kinetic' | 'heavy_ballistic_spray' | 'tactical_water_detonation' | 'he_fragmentation_aoe';
  baseRadius: number;
  shockwaveRings: number;
  waterShockwaves: boolean;
  shrapnelRayCount: number;
  debrisChunkCount: number;
  sparkCount: number;
  leavesCrater: boolean;
  coreColor: string;
  ringColor: string;
  sparkColor: string;
  smokeColor: string;
  soundEvent: string;
}

export const EXPLOSION_PROFILES: Record<ExplosionProfileId, ExplosionProfileDef> =
  (explosionProfilesJson as unknown as { profiles: Record<ExplosionProfileId, ExplosionProfileDef> }).profiles;
