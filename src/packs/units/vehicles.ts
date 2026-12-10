import { ActorPack } from '../../core/types';
import { defineUnit } from './shared';

const DESERT_VEHICLES_REF_CARD = '/assets/aistudio/a6af4203bdf2dbf94f54e451b3a47567_dc8fd773.jpg';

export const STUDIO_VEHICLE_UNITS: Record<string, ActorPack> = {
  technical_pickup: defineUnit(
    'technical_pickup',
    'عربة بيك أب هيلوكس (70-Series)',
    '_vehicle',
    { speed: 48, turnRate: 2.5, scale: 48, radius: 20 },
    {
      mode: 'bullet',
      label: 'رشق ثقيل 12.7 مم',
      shortLabel: 'DShK 12.7',
      category: 'armor',
      accentColor: '#ea580c',
      radius: 28
    },
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <rect x="8" y="19" width="42" height="26" rx="4" fill="#b89668" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="35" y="22" width="12" height="20" rx="2" fill="#1e293b"/>
      <rect x="11" y="22" width="21" height="20" rx="2" fill="#7a684f"/>
      <circle cx="21" cy="32" r="6" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>
      <rect x="21" y="30" width="32" height="4" rx="1" fill="#0f172a"/>
      <circle cx="15" cy="25" r="2.5" fill="#c89b5c"/>
      <circle cx="15" cy="39" r="2.5" fill="#c89b5c"/>
    </svg>`,
    {
      behavior: 'technical_guntruck',
      identity: {
        codeName: 'TECH-70',
        referenceCard: '/assets/aistudio/Technical_pickup_truck_reference__6fadb224_2K_9b6f0e0b.jpg',
        profileSpec: 'بيك أب دفع رباعي فئة 70 بصندوق خلفي مكشوف، مقاتلون في الصندوق، وزجاج أمامي مميز.',
        armamentSpec: 'رشاش ثقيل 12.7 مم (DShK/NSV) على قاعدة دوارة 360° مع شريط ذخيرة 12.7×108 مم وصناديق ذخيرة.',
        combatBehaviorSpec: 'دوران البرج نحو الهدف مع ارتداد السبطانة، سحابة دخان بارود، وإثارة غبار صحراوي عند التحرك.',
        impactSpec: 'رشق باليستي 12.7 مم يسبب تناثر شظايا وكتل خرسانية باتجاه الهدف.',
        explosionProfileId: 'hmg127_ballistic_spray',
        soundFolder: 'content/sounds/units/technical_pickup/'
      }
    }
  ),

  patriot_sam: defineUnit(
    'patriot_sam',
    'منظومة باتريوت للدفاع الجوي (MIM-104)',
    '_vehicle',
    { speed: 30, turnRate: 1.5, scale: 58, radius: 24 },
    {
      mode: 'interceptor',
      label: 'إطلاق صاروخ اعتراض جوي',
      shortLabel: 'PAC-3 اعتراض',
      category: 'armor',
      accentColor: '#38bdf8',
      radius: 46
    },
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <rect x="6" y="20" width="52" height="24" rx="3" fill="#b89f72" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="42" y="22" width="14" height="20" rx="2" fill="#8c7548" stroke="#0f172a" stroke-width="1.2"/>
      <rect x="47" y="24" width="6" height="16" rx="1" fill="#1e293b"/>
      <rect x="10" y="21" width="24" height="10" rx="1.5" fill="#d4be94" stroke="#0f172a" stroke-width="1.2"/>
      <rect x="10" y="33" width="24" height="10" rx="1.5" fill="#d4be94" stroke="#0f172a" stroke-width="1.2"/>
      <line x1="16" y1="21" x2="16" y2="43" stroke="#334155" stroke-width="1.4"/>
      <line x1="25" y1="21" x2="25" y2="43" stroke="#334155" stroke-width="1.4"/>
      <circle cx="38" cy="32" r="3.5" fill="#38bdf8"/>
    </svg>`,
    {
      identity: {
        codeName: 'MIM-104',
        referenceCard: DESERT_VEHICLES_REF_CARD,
        profileSpec: 'شاحنة قاطرة ثقيلة HEMTT صحراوية مع مقطورة إطلاق رباعية الأنابيب M903 بزاوية رفع تكتيكية.',
        armamentSpec: '4 حاويات إطلاق صواريخ اعتراضية PAC-3 موجهة بالرادار لاعتراض الأهداف الجوية والباليستية.',
        combatBehaviorSpec: 'انطلاق صاروخ اعتراضي سماوي المسار مع وميض إطلاق سريع وذيل دخاني أبيض رفيع.',
        impactSpec: 'اعتراض جوي متفجر يطلق 3 موجات صدمة زرقاء وشظايا ضوئية في السماء.',
        explosionProfileId: 'patriot_air_intercept',
        soundFolder: 'content/sounds/units/patriot_sam/'
      }
    }
  ),

  himars_mlrs: defineUnit(
    'himars_mlrs',
    'راجمة الصواريخ هيمارس (M142)',
    '_vehicle',
    { speed: 38, turnRate: 1.9, scale: 52, radius: 22 },
    {
      mode: 'missile',
      label: 'ضربة صاروخية موجهة GMLRS',
      shortLabel: 'رشقة GMLRS',
      category: 'armor',
      accentColor: '#ea580c',
      radius: 68
    },
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <rect x="9" y="20" width="46" height="24" rx="3" fill="#c2a974" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="38" y="22" width="15" height="20" rx="2" fill="#8c7548" stroke="#0f172a" stroke-width="1.2"/>
      <rect x="44" y="24" width="6" height="16" rx="1" fill="#1e293b"/>
      <rect x="12" y="23" width="24" height="18" rx="2" fill="#a89060" stroke="#0f172a" stroke-width="1.3"/>
      <circle cx="17" cy="27" r="2" fill="#ea580c"/>
      <circle cx="17" cy="32" r="2" fill="#ea580c"/>
      <circle cx="17" cy="37" r="2" fill="#ea580c"/>
      <line x1="12" y1="32" x2="36" y2="32" stroke="#334155" stroke-width="1.2"/>
    </svg>`,
    {
      identity: {
        codeName: 'M142-HIMARS',
        referenceCard: DESERT_VEHICLES_REF_CARD,
        profileSpec: 'شاحنة تكتيكية سداسية الدفع FMTV مدرعة الكابينة بلون صحراوي مع حاضن إطلاق خلفي دوار.',
        armamentSpec: 'حاضن سداسي لإطلاق صواريخ GMLRS عالية الدقة بعيدة المدى برأس حربي متشظٍ.',
        combatBehaviorSpec: 'إطلاق صاروخ قوسي بعيد المدى مع إضاءة أرضية برتقالية تحت المسار وسحابة عادم كثيفة.',
        impactSpec: 'انفجار GMLRS شديد التشظي يولّد 4 موجات صدمة متتالية وحفرة ميدانية.',
        explosionProfileId: 'himars_gmlrs_strike',
        soundFolder: 'content/sounds/units/himars_mlrs/'
      }
    }
  ),

  cram_phalanx: defineUnit(
    'cram_phalanx',
    'منظومة الدفاع القريب C-RAM Phalanx',
    '_vehicle',
    { speed: 31, turnRate: 1.7, scale: 56, radius: 23 },
    {
      mode: 'bullet',
      label: 'رشق دفاع قريب 20 مم سريع',
      shortLabel: 'Phalanx 20mm',
      category: 'armor',
      accentColor: '#38bdf8',
      radius: 36
    },
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <rect x="7" y="20" width="50" height="24" rx="3" fill="#c2a974" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="42" y="22" width="13" height="20" rx="2" fill="#8c7548" stroke="#0f172a" stroke-width="1.2"/>
      <rect x="47" y="24" width="6" height="16" rx="1" fill="#1e293b"/>
      <rect x="10" y="23" width="12" height="18" rx="1.5" fill="#475569" stroke="#0f172a" stroke-width="1.1"/>
      <circle cx="29" cy="32" r="8" fill="#64748b" stroke="#0f172a" stroke-width="1.4"/>
      <circle cx="29" cy="32" r="4.5" fill="#e2e8f0"/>
      <rect x="29" y="30.5" width="18" height="3" rx="1" fill="#0f172a"/>
    </svg>`,
    {
      identity: {
        codeName: 'C-RAM',
        referenceCard: DESERT_VEHICLES_REF_CARD,
        profileSpec: 'شاحنة HEMTT ثمانية الدفع تحمل قبة رادارية بيضاء مميزة ومدفع فولكان دوّار سداسي السبطانات.',
        armamentSpec: 'مدفع دوّار 20 مم M61A1 Phalanx بمعدل رمي فائق لاعتراض القذائف والطائرات المسيرة.',
        combatBehaviorSpec: 'إطلاق رشقة متسارعة من 8 قذائف مضيئة متتالية مع ارتداد السبطانة ووميض أزرق-ذهبي.',
        impactSpec: 'انفجار جوي متشظٍ عالي الكثافة لـ 20 مم يمزق الأهداف المقتربة.',
        explosionProfileId: 'cram_20mm_burst',
        soundFolder: 'content/sounds/units/cram_phalanx/'
      }
    }
  ),

  oshkosh_jltv: defineUnit(
    'oshkosh_jltv',
    'مدرعة أوشكوش التكتيكية (JLTV)',
    '_vehicle',
    { speed: 46, turnRate: 2.4, scale: 46, radius: 19 },
    {
      mode: 'bullet',
      label: 'نيران منصة RWS 12.7 مم',
      shortLabel: 'CROWS 12.7',
      category: 'armor',
      accentColor: '#f59e0b',
      radius: 26
    },
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <rect x="11" y="20" width="42" height="24" rx="4" fill="#c2a974" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="33" y="23" width="9" height="18" rx="1.5" fill="#1e293b"/>
      <rect x="16" y="23" width="15" height="18" rx="2" fill="#a89060"/>
      <circle cx="25" cy="32" r="5" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>
      <rect x="25" y="30.5" width="22" height="3" rx="1" fill="#0f172a"/>
    </svg>`,
    {
      identity: {
        codeName: 'JLTV-4X4',
        referenceCard: DESERT_VEHICLES_REF_CARD,
        profileSpec: 'مركبة تكتيكية خفيفة مدرعة 4×4 بهيكل مائل مقاوم للألغام وزجاج أمامي مقسوم.',
        armamentSpec: 'منصة أسلحة موجهة عن بعد CROWS برشاش 12.7 مم M2 مع أجهزة رصد حراري.',
        combatBehaviorSpec: 'حركة رشيقة وسريعة على التضاريس الصحراوية مع ارتداد البرج وإثارة غبار خفيف.',
        impactSpec: 'رشق باليستي دقيق 12.7 مم يثقب الدروع الخفيفة ويثير شظايا.',
        explosionProfileId: 'hmg127_ballistic_spray',
        soundFolder: 'content/sounds/units/oshkosh_jltv/'
      }
    }
  ),

  hmmwv_humvee: defineUnit(
    'hmmwv_humvee',
    'عربة همفي التكتيكية (M1151)',
    '_vehicle',
    { speed: 50, turnRate: 2.6, scale: 42, radius: 18 },
    {
      mode: 'bullet',
      label: 'نيران برج تكتيكي 7.62 مم',
      shortLabel: 'M240 7.62',
      category: 'armor',
      accentColor: '#eab308',
      radius: 22
    },
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <rect x="12" y="21" width="40" height="22" rx="3" fill="#c8b288" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="35" y="24" width="8" height="16" rx="1.5" fill="#1e293b"/>
      <rect x="16" y="24" width="17" height="16" rx="1.5" fill="#a89060"/>
      <circle cx="27" cy="32" r="4.5" fill="#334155" stroke="#0f172a" stroke-width="1.1"/>
      <rect x="27" y="31" width="19" height="2.2" rx="1" fill="#0f172a"/>
    </svg>`,
    {
      identity: {
        codeName: 'M1151-HMMWV',
        referenceCard: DESERT_VEHICLES_REF_CARD,
        profileSpec: 'عربة استطلاع ونقل تكتيكية 4×4 منخفضة المقطع مع سقف مائل وبرج حراسة محمي.',
        armamentSpec: 'رشاش متوسط 7.62 مم M240B على حلقة سقف مدرعة مع هوائيات اتصال مزدوجة.',
        combatBehaviorSpec: 'انطلاقة عالية المناورة للاستطلاع السريع مع رشقات تغطية مستمرة وغبار صحراوي.',
        impactSpec: 'إصابات باليستية مركزة 7.62 مم لتطهير المواقع الخفيفة.',
        explosionProfileId: 'ak762_impact',
        soundFolder: 'content/sounds/units/hmmwv_humvee/'
      }
    }
  ),

  het_dozer: defineUnit(
    'het_dozer',
    'ناقلة ثقيلة وجرافة مدرعة (HET & D9)',
    '_vehicle',
    { speed: 22, turnRate: 1.1, scale: 66, radius: 28 },
    {
      mode: 'scan',
      label: 'فتح ثغرات وهندسة ميدان',
      shortLabel: 'هندسة وفتح',
      category: 'armor',
      accentColor: '#d97706',
      radius: 72
    },
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
      <rect x="5" y="19" width="54" height="26" rx="3" fill="#8c7548" stroke="#0f172a" stroke-width="1.8"/>
      <rect x="42" y="21" width="15" height="22" rx="2" fill="#c2a974" stroke="#0f172a" stroke-width="1.3"/>
      <rect x="48" y="23" width="6" height="18" rx="1" fill="#1e293b"/>
      <rect x="8" y="22" width="29" height="20" rx="2" fill="#475569" stroke="#0f172a" stroke-width="1.2"/>
      <rect x="13" y="25" width="16" height="14" rx="1.5" fill="#d4be94" stroke="#0f172a" stroke-width="1.1"/>
      <rect x="29" y="22" width="4" height="20" rx="1" fill="#d97706"/>
    </svg>`,
    {
      identity: {
        codeName: 'M1070-D9',
        referenceCard: DESERT_VEHICLES_REF_CARD,
        profileSpec: 'شاحنة نقل دبابات ثقيلة M1070 HET 8×8 مع مقطورة منخفضة تحمل جرافة D9 مجنزرة مدرعة بشفرة أمامية.',
        armamentSpec: 'معدات هندسة قتالية وشفرة تجريف فولاذية مدعمة لفتح الممرات وتطهير العوائق اللوجستية.',
        combatBehaviorSpec: 'حركة ثقيلة بطيئة تُطلق نبضة مسح وتأمين هندسي مع دخان عادم داكن وتوهج محرك ثقيل.',
        impactSpec: 'نبضة تطهير هندسي تزيل العوائق الميدانية وتكشف المحاور الآمنة.',
        explosionProfileId: 'engineer_breach_clear',
        soundFolder: 'content/sounds/units/het_dozer/'
      }
    }
  )
};
