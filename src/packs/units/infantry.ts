import { ActorPack } from '../../core/types';
import yemeniCombatant from '../../../content/units/infantry/yemeni_combatant/unit.json';

/**
 * وحدات المشاة (الشخصيات).
 * لتعديل شخصية/وحدة: عدّل ملف JSON في content/units/infantry/<id>/unit.json
 * (الاسم، السرعة، نصف القطر، القدرة، الهوية، وحتى أيقونة svg).
 */
export const STUDIO_INFANTRY_UNITS: Record<string, ActorPack> = {
  yemeni_combatant: yemeniCombatant as unknown as ActorPack
};
