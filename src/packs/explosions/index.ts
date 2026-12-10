import { ExplosionProfileId } from '../../core/types';
import { EXPLOSION_PROFILES, ExplosionProfileDef } from './profiles';

export type { ExplosionProfileDef };
export { EXPLOSION_PROFILES };

export function getExplosionProfile(id?: ExplosionProfileId): ExplosionProfileDef | undefined {
  if (!id) return undefined;
  return EXPLOSION_PROFILES[id];
}
