import { ActorPack } from '../../core/types';
import nimitzCarrier from '../../../content/units/naval/nimitz_carrier/unit.json';

/**
 * الوحدات البحرية.
 * لتعديل وحدة بحرية: عدّل ملفها في content/units/naval/<id>/unit.json
 */
export const STUDIO_NAVAL_UNITS: Record<string, ActorPack> = {
  nimitz_carrier: nimitzCarrier as unknown as ActorPack
};
