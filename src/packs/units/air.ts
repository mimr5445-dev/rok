import { ActorPack } from '../../core/types';
import { defineUnit } from './shared';

export const STUDIO_AIR_UNITS: Record<string, ActorPack> = {
  vulcan_drone: defineUnit(
    'vulcan_drone',
    'مسيّرة انقضاضية KD-12 فولكان',
    '_air',
    { speed: 105, turnRate: 2.8, scale: 54, radius: 23 },
    {
      mode: 'airstrike',
      label: 'انقضاض متشظٍ (تدمير ذاتي)',
      shortLabel: 'انقضاض KD-12',
      category: 'air',
      accentColor: '#f97316',
      radius: 68
    },
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <polygon points="58,32 35,26 14,9 19,27 7,32 19,37 14,55 35,38" fill="#475569" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/>
      <polygon points="48,32 34,28 24,32 34,36" fill="#64748b"/>
      <circle cx="51" cy="32" r="2.8" fill="#38bdf8"/>
      <line x1="6" y1="24" x2="6" y2="40" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
    {
      behavior: 'kamikaze',
      identity: {
        codeName: 'KD-12',
        referenceCard: '/assets/aistudio/Attack_drone_reference_sheet_b17c39df_2K_51d4225a.jpg',
        profileSpec: 'بدن مخفي بأجنحة عالية وذيل على شكل V، قبة مستشعر بصري/حراري أمامية، ومروحة دفع خلفية.',
        armamentSpec: 'رأس حربي شديد الانفجار متشظٍ داخلي مع صاعق تصادمي أمامي.',
        combatBehaviorSpec: 'تحليق ثابت ثم انقضاض حاد بميلان المقدمة للأسفل وتدمير ذاتي لحظة الاصطدام بالهدف.',
        impactSpec: 'انفجار شديد الانفجار متشظٍ بحلقات دمار متحدة المركز وأكثر من 20 شعاع شظايا قطرياً.',
        explosionProfileId: 'vulcan_he_frag',
        soundFolder: 'content/sounds/units/vulcan_drone/'
      }
    }
  )
};
