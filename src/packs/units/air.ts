import { ActorPack } from '../../core/types';
import vulcanDrone from '../../../content/units/air/vulcan_drone/unit.json';

/**
 * الوحدات الجوية.
 * لتعديل وحدة جوية: عدّل ملفها في content/units/air/<id>/unit.json
 */
export const STUDIO_AIR_UNITS: Record<string, ActorPack> = {
  vulcan_drone: vulcanDrone as unknown as ActorPack
};
