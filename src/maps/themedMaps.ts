import { MapPack, NavCell } from '../core/types';

function buildEuAmberCorridorMap(): MapPack {
  // Image aspect: 736 x 449 (~1.6392). 1440 x 880 = 1.6364 with cellSize = 20 (72 x 44).
  const width = 1440;
  const height = 880;
  const cellSize = 20;
  const cols = width / cellSize;
  const rows = height / cellSize;
  const navGrid: NavCell[] = new Array(cols * rows).fill(0);

  // North Sea / Channel at upper-left corner
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const wx = x * cellSize + 10;
      const wy = y * cellSize + 10;
      const inNorthSea = wx < 310 && wy < 290 && wx + wy * 0.85 < 445;
      if (inNorthSea) {
        navGrid[y * cols + x] = 1;
      }
    }
  }

  return {
    id: 'eu_amber_corridor',
    title: 'الممر اللوجستي الأوروبي (أوروبا الوسطى)',
    kind: 'tactical',
    width,
    height,
    cellSize,
    cols,
    rows,
    navGrid,
    svgOrUrl: '/assets/aistudio/669d277a0c0baf8f7c8aab286fc2532c_ec43894b.jpg',
    unitScaleMultiplier: 0.92,
    anchors: {
      west_hub: { x: 265, y: 422, label: 'المحور الغربي' },
      benelux_node: { x: 420, y: 265, label: 'محور الشمال الغربي' },
      north_coast: { x: 458, y: 120, label: 'الميناء الشمالي' },
      central_crossing: { x: 642, y: 472, label: 'العقدة المركزية' },
      bavaria_node: { x: 862, y: 520, label: 'القطاع الجنوبي' },
      east_terminal: { x: 1178, y: 496, label: 'المحطة الشرقية' },
      north_sea: { x: 120, y: 110, label: 'بحر الشمال' }
    },
    zones: {
      amber_corridor: {
        id: 'amber_corridor',
        label: 'الممر اللوجستي الرئيسي',
        polygon: [
          { x: 250, y: 385 },
          { x: 645, y: 425 },
          { x: 1200, y: 455 },
          { x: 1200, y: 565 },
          { x: 860, y: 575 },
          { x: 250, y: 465 }
        ]
      }
    }
  };
}

function buildArcticEnergyCmdMap(): MapPack {
  // Image aspect: 736 x 414 (exact 16:9). 1600 x 900 with cellSize = 20 (80 x 45).
  const width = 1600;
  const height = 900;
  const cellSize = 20;
  const cols = width / cellSize;
  const rows = height / cellSize;
  const navGrid: NavCell[] = new Array(cols * rows).fill(0);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const wx = x * cellSize + 10;
      const wy = y * cellSize + 10;
      const inArcticStrip = wy < 148;
      const inBarentsGulf = wx >= 440 && wx <= 740 && wy < 225;
      const inKaraGulf = wx >= 920 && wx <= 1180 && wy < 215;
      const inOkhotskSea = wx >= 1270 && wy >= 520;
      if (inArcticStrip || inBarentsGulf || inKaraGulf || inOkhotskSea) {
        navGrid[y * cols + x] = 1;
      }
    }
  }

  return {
    id: 'arctic_energy_cmd',
    title: 'القيادة القطبية والطاقة (أوراسيا)',
    kind: 'geopolitical',
    width,
    height,
    cellSize,
    cols,
    rows,
    navGrid,
    svgOrUrl: '/assets/aistudio/e3fe57a44ee91114e44cbb79794021c8_bdde638d.jpg',
    unitScaleMultiplier: 0.9,
    anchors: {
      arctic_fleet: { x: 600, y: 110, label: 'الأسطول القطبي' },
      western_sector: { x: 520, y: 390, label: 'القطاع الغربي' },
      energy_center: { x: 760, y: 365, label: 'مركز الطاقة الشمالي' },
      ural_corridor: { x: 960, y: 455, label: 'ممر الأورال' },
      siberian_hub: { x: 1140, y: 410, label: 'قطاع سيبيريا' },
      far_east_cmd: { x: 1340, y: 430, label: 'القيادة الشرقية' },
      okhotsk_bay: { x: 1390, y: 690, label: 'بحر أوخوتسك' }
    },
    zones: {
      northern_energy_belt: {
        id: 'northern_energy_belt',
        label: 'حزام الطاقة القطبي',
        polygon: [
          { x: 460, y: 270 },
          { x: 1240, y: 260 },
          { x: 1240, y: 520 },
          { x: 460, y: 520 }
        ]
      }
    }
  };
}

function buildNightOpsGlobeMap(): MapPack {
  // Image aspect: 736 x 414 (exact 16:9). 1600 x 900 with cellSize = 20 (80 x 45).
  const width = 1600;
  const height = 900;
  const cellSize = 20;
  const cols = width / cellSize;
  const rows = height / cellSize;
  const navGrid: NavCell[] = new Array(cols * rows).fill(0);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const wx = x * cellSize + 10;
      const wy = y * cellSize + 10;
      const inAtlantic = wx >= 210 && wx <= 425 && wy >= 340 && wy <= 830;
      const inIndianOcean = wx >= 725 && wx <= 965 && wy >= 520 && wy <= 835;
      if (inAtlantic || inIndianOcean) {
        navGrid[y * cols + x] = 1;
      }
    }
  }

  return {
    id: 'night_ops_globe',
    title: 'غرفة العمليات الليلية العالمية',
    kind: 'geopolitical',
    width,
    height,
    cellSize,
    cols,
    rows,
    navGrid,
    svgOrUrl: '/assets/aistudio/6fa42edc02238f8c45c5054c514a0ff9_ecfda5cc.jpg',
    unitScaleMultiplier: 0.88,
    anchors: {
      europe_node: { x: 515, y: 268, label: 'محور أوروبا' },
      iberia_ring: { x: 462, y: 392, label: 'نقطة إيبيريا' },
      africa_north: { x: 535, y: 478, label: 'شمال أفريقيا' },
      mideast_hub: { x: 685, y: 418, label: 'الشرق الأوسط' },
      south_asia_ring: { x: 855, y: 422, label: 'نقطة جنوب آسيا' },
      east_africa_ring: { x: 660, y: 702, label: 'شرق أفريقيا' },
      atlantic_ocean: { x: 315, y: 480, label: 'المحيط الأطلسي' },
      indian_ocean: { x: 810, y: 645, label: 'المحيط الهندي' }
    },
    zones: {
      emea_theater: {
        id: 'emea_theater',
        label: 'مسرح العمليات الليلية',
        polygon: [
          { x: 430, y: 220 },
          { x: 880, y: 240 },
          { x: 880, y: 540 },
          { x: 450, y: 560 }
        ]
      }
    }
  };
}

export const BUILT_IN_THEMED_MAPS: Record<string, MapPack> = {
  eu_amber_corridor: buildEuAmberCorridorMap(),
  arctic_energy_cmd: buildArcticEnergyCmdMap(),
  night_ops_globe: buildNightOpsGlobeMap()
};

export const BUILT_IN_THEMED_MAP_IDS = new Set<string>(Object.keys(BUILT_IN_THEMED_MAPS));
