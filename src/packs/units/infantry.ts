import { ActorPack } from '../../core/types';
import { defineUnit } from './shared';

export const STUDIO_INFANTRY_UNITS: Record<string, ActorPack> = {
  yemeni_combatant: defineUnit(
    'yemeni_combatant',
    'مقاتل يمني (YEM-07)',
    '_person',
    { speed: 24, turnRate: 7, scale: 36, radius: 14 },
    {
      mode: 'bullet',
      label: 'إطلاق 7.62×39 مم',
      shortLabel: 'AK 7.62',
      category: 'infantry',
      accentColor: '#f59e0b',
      radius: 18
    },
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <circle cx="32" cy="15" r="8" fill="#c89b5c" stroke="#0f172a" stroke-width="1.6"/>
      <path d="M25 14 Q32 9 39 14" fill="none" stroke="#926a3c" stroke-width="2"/>
      <path d="M22 25h20l3 29H19z" fill="#8b7a5e" stroke="#0f172a" stroke-width="1.5"/>
      <rect x="24" y="26" width="16" height="10" rx="2" fill="#4b3d2b"/>
      <path d="M28 38 L34 45 L31 46 Z" fill="#b45309"/>
      <rect x="28" y="29" width="25" height="3.5" rx="1" fill="#1e293b"/>
      <rect x="19" y="28" width="10" height="4" rx="1" fill="#7c4d2b"/>
      <path d="M38 32 Q41 39 39 42" fill="none" stroke="#1e293b" stroke-width="2.6"/>
    </svg>`,
    {
      behavior: 'infantry_assault',
      identity: {
        codeName: 'YEM-07',
        referenceCard: '/assets/aistudio/Yemeni_soldier_carrying_assault___dd07005d_2K_81e6d66b.jpg',
        profileSpec: 'عمامة تقليدية، ثوب، جعبة صدرية للمخازن، جنبية تقليدية، وبندقية كلاشينكوف.',
        armamentSpec: 'بندقية هجومية طراز AK بأخمص خشبي ومخزن منحنٍ عيار 7.62×39 مم.',
        combatBehaviorSpec: 'وضع اشتباك منخفض مع ارتداد السبطانة وقذف فوارغ النحاس أثناء الرمي.',
        impactSpec: 'مسار 7.62 مم ينتهي بوميض حركي وتناثر شظايا دقيقة دون حفر انفجارية.',
        explosionProfileId: 'ak762_impact',
        soundFolder: 'content/sounds/units/yemeni_combatant/'
      }
    }
  )
};
