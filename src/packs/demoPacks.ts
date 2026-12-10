import { ActorPack, ActorTemplate, MapPack, NavCell } from '../core/types';
import { STUDIO_ACTORS, STUDIO_TEMPLATES } from './studioUnits';

export const TEMPLATES: Record<string, ActorTemplate> = STUDIO_TEMPLATES;

export const DEMO_ACTORS: Record<string, ActorPack> = {
  ...STUDIO_ACTORS
};

function buildStraitMap(): MapPack {
  const width = 1200;
  const height = 800;
  const cellSize = 20;
  const cols = width / cellSize;
  const rows = height / cellSize;
  const navGrid: NavCell[] = new Array(cols * rows).fill(0);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const wx = x * cellSize + 10;
      const wy = y * cellSize + 10;
      const inWestSea = wx < 420 && wy > 320;
      const inStrait = wx >= 380 && wx <= 820 && wy > 460 && wy < 640;
      const inEastSea = wx > 780 && wy > 250;
      if (inWestSea || inStrait || inEastSea) navGrid[y * cols + x] = 1;
    }
  }

  const svgOrUrl = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
    <defs>
      <pattern id="gridStrait" width="60" height="60" patternUnits="userSpaceOnUse">
        <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#94a3b8" stroke-width="0.6" opacity="0.14"/>
      </pattern>
    </defs>
    <rect width="1200" height="800" fill="#1b2636"/>
    <path d="M0,320 L420,320 L420,460 L780,460 L780,250 L1200,250 L1200,800 L0,800 Z" fill="#0b2842"/>
    <path d="M380,640 L820,640 L820,800 L380,800 Z" fill="#253344"/>
    <rect width="1200" height="800" fill="url(#gridStrait)"/>
    <path d="M0,320 L420,320 L420,460 L780,460 L780,250 L1200,250" fill="none" stroke="#38bdf8" stroke-width="3" opacity="0.55"/>
    <path d="M380,800 L380,640 L820,640 L820,800" fill="none" stroke="#38bdf8" stroke-width="2.5" opacity="0.45"/>
    <line x1="220" y1="0" x2="280" y2="320" stroke="#64748b" stroke-width="2.5" stroke-dasharray="10 8"/>
    <line x1="650" y1="0" x2="620" y2="460" stroke="#64748b" stroke-width="2.5" stroke-dasharray="10 8"/>
    <text x="150" y="130" fill="#94a3b8" font-size="22" font-family="IBM Plex Sans Arabic, system-ui, sans-serif">الإقليم الغربي</text>
    <text x="510" y="130" fill="#94a3b8" font-size="22" font-family="IBM Plex Sans Arabic, system-ui, sans-serif">شبه الجزيرة</text>
    <text x="950" y="130" fill="#94a3b8" font-size="22" font-family="IBM Plex Sans Arabic, system-ui, sans-serif">الساحل الشرقي</text>
    <text x="540" y="560" fill="#38bdf8" font-size="20" font-family="IBM Plex Sans Arabic, system-ui, sans-serif" opacity="0.75">المضيق البحري</text>
  </svg>`;

  return {
    id: 'geopolitics_strait',
    title: 'خريطة سياسية: المضيق البحري',
    kind: 'geopolitical',
    width,
    height,
    cellSize,
    cols,
    rows,
    navGrid,
    svgOrUrl,
    unitScaleMultiplier: 0.72,
    anchors: {
      capital_north: { x: 180, y: 200, label: 'العاصمة' },
      peninsula_center: { x: 560, y: 280, label: 'وسط الجزيرة' },
      coast_point_1: { x: 580, y: 420, label: 'نقطة المراقبة' },
      port_south: { x: 180, y: 540, label: 'الميناء الغربي' },
      strait_gate: { x: 600, y: 550, label: 'بوابة المضيق' },
      port_east: { x: 1020, y: 420, label: 'الميناء الشرقي' }
    },
    zones: {
      corridor_south: {
        id: 'corridor_south',
        label: 'ممر المضيق',
        polygon: [
          { x: 400, y: 470 },
          { x: 800, y: 470 },
          { x: 800, y: 635 },
          { x: 400, y: 635 }
        ]
      },
      north_sector: {
        id: 'north_sector',
        label: 'الإقليم الشمالي',
        polygon: [
          { x: 260, y: 40 },
          { x: 630, y: 40 },
          { x: 615, y: 450 },
          { x: 425, y: 450 },
          { x: 425, y: 310 },
          { x: 280, y: 310 }
        ]
      }
    }
  };
}

function buildValleyMap(): MapPack {
  const width = 1200;
  const height = 800;
  const cellSize = 20;
  const cols = width / cellSize;
  const rows = height / cellSize;
  const navGrid: NavCell[] = new Array(cols * rows).fill(0);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const wx = x * cellSize + 10;
      const wy = y * cellSize + 10;
      const isRiver = wx >= 540 && wx <= 640;
      const isBridge = wy >= 350 && wy <= 430;
      if (isRiver && !isBridge) navGrid[y * cols + x] = 1;
      if (wx >= 760 && wx <= 860 && wy >= 100 && wy <= 280) navGrid[y * cols + x] = 2;
    }
  }

  const svgOrUrl = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
    <defs>
      <pattern id="gridValley" width="60" height="60" patternUnits="userSpaceOnUse">
        <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#e7e5e4" stroke-width="0.6" opacity="0.1"/>
      </pattern>
    </defs>
    <rect width="1200" height="800" fill="#3a4732"/>
    <rect width="1200" height="800" fill="url(#gridValley)"/>
    <path d="M160,400 L530,390 M650,390 L1000,480" stroke="#a8a29e" stroke-width="18" stroke-linecap="round" fill="none" opacity="0.4"/>
    <path d="M450,230 L535,380 M645,380 L950,170" stroke="#a8a29e" stroke-width="10" stroke-linecap="round" fill="none" opacity="0.28"/>
    <rect x="540" y="0" width="100" height="800" fill="#1d4ed8" opacity="0.72"/>
    <line x1="540" y1="0" x2="540" y2="800" stroke="#60a5fa" stroke-width="2" opacity="0.5"/>
    <line x1="640" y1="0" x2="640" y2="800" stroke="#60a5fa" stroke-width="2" opacity="0.5"/>
    <rect x="530" y="350" width="120" height="80" rx="4" fill="#78716c" stroke="#e7e5e4" stroke-width="3.5"/>
    <line x1="534" y1="390" x2="646" y2="390" stroke="#d6d3d1" stroke-width="2" stroke-dasharray="10 8" opacity="0.7"/>
    <rect x="760" y="100" width="100" height="180" rx="20" fill="#57534e" stroke="#292524" stroke-width="4"/>
    <rect x="774" y="122" width="72" height="136" rx="14" fill="#44403c" stroke="#78716c" stroke-width="1.5" opacity="0.7"/>
    <text x="562" y="338" fill="#fef08a" font-size="16" font-family="IBM Plex Sans Arabic, system-ui, sans-serif">الجسر</text>
    <text x="790" y="195" fill="#e7e5e4" font-size="16" font-family="IBM Plex Sans Arabic, system-ui, sans-serif">جبل</text>
  </svg>`;

  return {
    id: 'tactical_valley',
    title: 'خريطة ميدان: الوادي والجسر',
    kind: 'tactical',
    width,
    height,
    cellSize,
    cols,
    rows,
    navGrid,
    svgOrUrl,
    unitScaleMultiplier: 1.0,
    anchors: {
      base_blue: { x: 180, y: 400, label: 'القاعدة الغربية' },
      bridge_mid: { x: 590, y: 390, label: 'الجسر الأوسط' },
      outpost_site: { x: 450, y: 230, label: 'موقع الإمداد' },
      hill_east: { x: 980, y: 490, label: 'المرتفع الشرقي' },
      north_flank: { x: 950, y: 170, label: 'الجناح الشمالي' }
    },
    zones: {
      east_sector: {
        id: 'east_sector',
        label: 'القطاع الشرقي',
        polygon: [
          { x: 660, y: 60 },
          { x: 1140, y: 60 },
          { x: 1140, y: 740 },
          { x: 660, y: 740 }
        ]
      }
    }
  };
}

export const DEMO_MAPS: Record<string, MapPack> = {
  geopolitics_strait: buildStraitMap(),
  tactical_valley: buildValleyMap()
};
