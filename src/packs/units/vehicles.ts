import { ActorPack } from '../../core/types';
import technicalPickup from '../../../content/units/vehicles/technical_pickup/unit.json';
import patriotSam from '../../../content/units/vehicles/patriot_sam/unit.json';
import himarsMlrs from '../../../content/units/vehicles/himars_mlrs/unit.json';
import cramPhalanx from '../../../content/units/vehicles/cram_phalanx/unit.json';
import oshkoshJltv from '../../../content/units/vehicles/oshkosh_jltv/unit.json';
import hmmwvHumvee from '../../../content/units/vehicles/hmmwv_humvee/unit.json';
import hetDozer from '../../../content/units/vehicles/het_dozer/unit.json';

/**
 * وحدات الآليات/المركبات البرية.
 * لتعديل آلية (سرعة، دوران، سلاح، هوية، أيقونة): عدّل ملفها في content/units/vehicles/<id>/unit.json
 */
export const STUDIO_VEHICLE_UNITS: Record<string, ActorPack> = {
  technical_pickup: technicalPickup as unknown as ActorPack,
  patriot_sam: patriotSam as unknown as ActorPack,
  himars_mlrs: himarsMlrs as unknown as ActorPack,
  cram_phalanx: cramPhalanx as unknown as ActorPack,
  oshkosh_jltv: oshkoshJltv as unknown as ActorPack,
  hmmwv_humvee: hmmwvHumvee as unknown as ActorPack,
  het_dozer: hetDozer as unknown as ActorPack
};
