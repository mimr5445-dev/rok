import { ActorPack } from '../../core/types';
import { defineUnit } from './shared';

export const STUDIO_NAVAL_UNITS: Record<string, ActorPack> = {
  nimitz_carrier: defineUnit(
    'nimitz_carrier',
    'حاملة طائرات نيميتز (CVN-68)',
    '_carrier',
    { speed: 22, turnRate: 0.75, scale: 98, radius: 38 },
    {
      mode: 'airstrike',
      label: 'إقلاع مقاتلة F/A-18',
      shortLabel: 'طلعة F/A-18',
      category: 'naval',
      accentColor: '#38bdf8',
      radius: 62
    },
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 64">
      <polygon points="6,20 66,12 75,32 66,52 6,44" fill="#475569" stroke="#0f172a" stroke-width="2"/>
      <line x1="12" y1="38" x2="68" y2="18" stroke="#facc15" stroke-width="1.6" stroke-dasharray="4 3"/>
      <line x1="12" y1="32" x2="66" y2="14" stroke="#f8fafc" stroke-width="1.4"/>
      <line x1="46" y1="36" x2="72" y2="34" stroke="#94a3b8" stroke-width="1.5"/>
      <line x1="46" y1="41" x2="72" y2="39" stroke="#94a3b8" stroke-width="1.5"/>
      <rect x="34" y="42" width="16" height="8" rx="1.5" fill="#64748b" stroke="#0f172a" stroke-width="1.2"/>
      <circle cx="42" cy="46" r="2.2" fill="#38bdf8"/>
    </svg>`,
    {
      behavior: 'carrier_sortie',
      identity: {
        codeName: 'CVN-68',
        referenceCard: '/assets/aistudio/Aircraft_carrier_reference_card___575d3d69_aaeb9a2f.jpg',
        profileSpec: 'مدرج طيران مائل بعلامات الإقلاع الصفراء، جزيرة قيادة جانبية، مصاعد طائرات، ورادار دوار.',
        armamentSpec: 'مقلاع بخاري لإطلاق مقاتلات F/A-18 Hornet مع درع صد العادم ومنظومة إطلاق صواريخ سطح-جو.',
        combatBehaviorSpec: 'وميض بخار من المقلاع الأمامي مع إقلاع مقاتلة F/A-18 تحلق في قوس جوي نحو الهدف.',
        impactSpec: 'انفجار تكتيكي أبيض-سماوي مع موجات صدمية مائية وعمود رذاذ في البحر أو ضربة دقيقة على اليابسة.',
        explosionProfileId: 'carrier_water_detonation',
        soundFolder: 'content/sounds/units/nimitz_carrier/'
      }
    }
  )
};
