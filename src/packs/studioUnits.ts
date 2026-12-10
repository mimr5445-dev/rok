import { ActorPack } from '../core/types';
import { STUDIO_TEMPLATES } from './units/shared';
import { STUDIO_INFANTRY_UNITS } from './units/infantry';
import { STUDIO_VEHICLE_UNITS } from './units/vehicles';
import { STUDIO_NAVAL_UNITS } from './units/naval';
import { STUDIO_AIR_UNITS } from './units/air';
import { STUDIO_BUILDING_UNITS } from './units/buildings';

export { STUDIO_TEMPLATES };

export const STUDIO_ACTORS: Record<string, ActorPack> = {
  ...STUDIO_INFANTRY_UNITS,
  ...STUDIO_VEHICLE_UNITS,
  ...STUDIO_NAVAL_UNITS,
  ...STUDIO_AIR_UNITS,
  ...STUDIO_BUILDING_UNITS
};
