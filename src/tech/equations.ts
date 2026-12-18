import { EntityState, ProjectileState } from '../core/types';

export type EasingMode = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut';
export type TeamColorShaderMode =
  | 'pureGreenTeamColor'
  | 'hueShiftTeamColor'
  | 'hueAddTeamColor'
  | 'plain';

export interface PipelineStepSpec {
  step: number;
  id: string;
  nameAr: string;
  engineRef: string;
  equation: string;
  detailAr: string;
}

export interface EquationCatalogEntry {
  id: string;
  titleAr: string;
  category: 'simulation' | 'animation' | 'logic' | 'pathfinding' | 'shader';
  formula: string;
  descriptionAr: string;
}

export interface EvidenceMatrixRow {
  item: string;
  status: 'confirmed' | 'analysis' | 'rejected';
  labelAr: string;
  evidenceAr: string;
  impactAr: string;
}

export const TECH_PIPELINE_STEPS_14: readonly PipelineStepSpec[] = [
  {
    step: 1,
    id: '01',
    nameAr: 'تطبيق معامل السرعة bt',
    engineRef: 'Step 01 · TimeScale',
    equation: 'dt_eff = dt_base * clamp(bt, 0.25, 4)',
    detailAr: '1x مقفل في المزامنة الشبكية، وحتى 4x في المحاكاة المحلية.'
  },
  {
    step: 2,
    id: '02',
    nameAr: 'فحص بوابة الشبكة (Lockstep Barrier)',
    engineRef: 'NetEngine.c(dt)',
    equation: 'blocked = (tick >= nextBlockingFrame)',
    detailAr: 'يمنع التقدم المنطقي عند تأخر الحزم حتى تصل دفعة T+Q.'
  },
  {
    step: 3,
    id: '03',
    nameAr: 'تجميع الزمن المنطقي الثابت',
    engineRef: 'FixedAccumulator',
    equation: 'acc += dt_eff; alpha = acc / DT',
    detailAr: 'فصل تردد المنطق (30/60 Hz) عن تردد العرض (120 FPS).'
  },
  {
    step: 4,
    id: '04',
    nameAr: 'تنفيذ طابور CommandController',
    engineRef: 'CommandBus.flushAt(tick)',
    equation: 'execTick = issuedTick + Q',
    detailAr: 'تنفيذ جميع الأوامر المجدولة لنفس التكة قبل تحديث الكيانات.'
  },
  {
    step: 5,
    id: '05',
    nameAr: 'توثيق مسار الإعادة (Replay Stream)',
    engineRef: 'ReplayRecorder',
    equation: 'log[tick].push(cmd)',
    detailAr: 'حفظ الأوامر فقط مع البذرة الحتمية دون تسجيل إحداثيات كل إطار.'
  },
  {
    step: 6,
    id: '06',
    nameAr: 'تحديث عداد الإطار المنطقي',
    engineRef: 'tick++',
    equation: 'tick_next = tick + 1',
    detailAr: 'المرجع الزمني الوحيد للحتمية وتزامن السلاسل الزمنية.'
  },
  {
    step: 7,
    id: '07',
    nameAr: 'تصفير وتحديث أعلام الفصائل',
    engineRef: 'FactionFlags.step()',
    equation: 'factionStats[f].resetFrameFlags()',
    detailAr: 'تجهيز عدادات الكيانات والموارد وإحصائيات الفصيل للتكة الحالية.'
  },
  {
    step: 8,
    id: '08',
    nameAr: 'تحديث المناطق والضباب البصري',
    engineRef: 'Zones & Visibility',
    equation: 'opacity += sign(target - opacity) * rate * DT',
    detailAr: 'استيفاء شفافية المناطق التكتيكية وتحديث الرؤية.'
  },
  {
    step: 9,
    id: '09',
    nameAr: 'حركة الوحدات والملاحة السلسة',
    engineRef: 'stepEntitiesMovement()',
    equation: 'v = min(v_max, v + a*DT); p += dir * v * throttle * DT',
    detailAr: 'حفظ prevX/prevY للاستيفاء وتدوير الهيكل بقوس واقعي دون شقلبة.'
  },
  {
    step: 10,
    id: '10',
    nameAr: 'تفعيل الكيانات والإنشاءات المكتملة',
    engineRef: 'BuildProgressSync',
    equation: 'progress = min(1, progress + buildRate * DT)',
    detailAr: 'إطلاق أحداث .built و .arrived فور اكتمال الإنشاء أو الوصول.'
  },
  {
    step: 11,
    id: '11',
    nameAr: 'إعادة بناء الفهرس المكاني SpatialGrid',
    engineRef: 'SpatialGrid.rebuild()',
    equation: 'cell = floor(y/cs)*cols + floor(x/cs)',
    detailAr: 'تحويل استعلامات القرب من O(N²) إلى بحث محلي داخل الخلايا.'
  },
  {
    step: 12,
    id: '12',
    nameAr: 'تحديث المقذوفات والانفجارات',
    engineRef: 'stepCombatAndEffects()',
    equation: 'alt(p) = sin(p * PI) * h_peak',
    detailAr: 'مسارات باليستية واستعلام أضرار الانفجار عبر SpatialGrid.'
  },
  {
    step: 13,
    id: '13',
    nameAr: 'تقييم شجرة LogicBoolean AST والمؤقتات',
    engineRef: 'LogicBoolean.eval(scope)',
    equation: 'O(nodes) AST eval + cooldown -= DT',
    detailAr: 'تقييم شروط autoTrigger المترجمة مسبقاً وتحديث @memory.'
  },
  {
    step: 14,
    id: '14',
    nameAr: 'تنظيف الآثار والفحص الدوري Checksum',
    engineRef: 'Cleanup & FNV-1a',
    equation: 'h = ((h ^ val) * 16777619) >>> 0',
    detailAr: 'تنظيف الفوهات والحفر القديمة وفحص تطابق الحالة كل 300 تكة.'
  }
];

export const TECH_EQUATIONS_CATALOG: readonly EquationCatalogEntry[] = [
  {
    id: 'eq_fixed_tick',
    titleAr: 'معادلة التراكم الزمني الثابت (Fixed-Timestep & Alpha)',
    category: 'simulation',
    formula: 'acc = clamp(acc + rawDt * speed, 0, maxSteps * DT); alpha = acc / DT',
    descriptionAr: 'تفصل سرعة الفيزياء الثابتة عن معدل عرض الشاشة (30/60/120/144 Hz) مع توفير معامل الاستيفاء alpha.'
  },
  {
    id: 'eq_double_buffer_lerp',
    titleAr: 'استيفاء المخزن المزدوج (Double Buffer Interpolation)',
    category: 'animation',
    formula: 'renderVal = prevVal + (currVal - prevVal) * alpha',
    descriptionAr: 'تدمج حالة الإطار المنطقي السابق والحالي لإخراج حركة حريرية خالية من التقطيع عند 120 FPS.'
  },
  {
    id: 'eq_easing',
    titleAr: 'معادلات التنعيم الحركي (Easing Functions)',
    category: 'animation',
    formula: 'EaseOut: 1 - (1 - t)^2 | EaseIn: t^2 | EaseInOut: 4t^3 / 1-(-2t+2)^3/2',
    descriptionAr: 'تُطبق على حركة الكاميرا، الإقلاع والهبوط، وتوسع موجات الصدمة والضربات التكتيكية.'
  },
  {
    id: 'eq_fnv1a',
    titleAr: 'بصمة التزامن الحتمية (FNV-1a 32-bit Checksum)',
    category: 'simulation',
    formula: 'H_0 = 2166136261; H_{i+1} = ((H_i XOR data_i) * 16777619) mod 2^32',
    descriptionAr: 'تكشف أي انحراف بمقدار 0.01 بكسل بين محاكاتين خلال أقل من 0.1ms عند كل 300 تكة.'
  },
  {
    id: 'eq_team_shader',
    titleAr: 'معادلة مظلل ألوان الفرق (Team Color Pixel Pass)',
    category: 'shader',
    formula: 'pureGreen: RGB_out = RGB_team * (G_src / 255) when G > 1.4*max(R,B)',
    descriptionAr: 'إعادة تلوين الوحدات ديناميكياً عبر قناة القناع الخضراء أو إزاحة HSL دون تكرار الأنسجة.'
  },
  {
    id: 'eq_bidirectional_astar',
    titleAr: 'توقف الالتقاء في Bidirectional A*',
    category: 'pathfinding',
    formula: 'f_F(u) + f_B(v) >= bestCost (g_F(m) + g_B(m))',
    descriptionAr: 'بحث متقابل من البداية والهدف يقلص مساحة الاستكشاف بنسبة 35%–65% مقارنة بالبحث الأحادي.'
  },
  {
    id: 'eq_spatial_grid',
    titleAr: 'تقليص التعقيد المكاني عبر SpatialGrid',
    category: 'pathfinding',
    formula: 'Ops_grid = N * (1 + (N / C_total) * 4)  <<  Ops_brute = N*(N-1)/2',
    descriptionAr: 'استبدال الفحص التربيعي O(N²) بفهرسة شبكية O(N) تُبنى كل تكة بمجمّع ثابت خالٍ من GC.'
  },
  {
    id: 'eq_logic_ast',
    titleAr: 'تقييم شجرة LogicBoolean في زمن خطي O(nodes)',
    category: 'logic',
    formula: 'Compile(expr) -> AST (Once at Load); Eval(AST, scope) -> bool (Every Tick)',
    descriptionAr: 'تجنب إعادة تحليل النصوص في الحلقة الحرجة عبر تجميع الشروط في شجرة AST وتقييمها مباشرة.'
  }
];

export const ARCHITECTURAL_EVIDENCE_MATRIX: readonly EvidenceMatrixRow[] = [
  {
    item: 'نواة سياقية موحدة + آلة حالة عليا (GameStateMachine)',
    status: 'confirmed',
    labelAr: 'مؤكد ومطبق',
    evidenceAr: 'حصر دورة اللعب في 5 حالات عليا وناقل أوامر CommandBus موحد.',
    impactAr: 'يمنع تسرب المؤقتات ويضمن انتقالاً فورياً (< 100ms) عند البدء أو الإعادة.'
  },
  {
    item: 'Lockstep حتمي (T+Q) + Checksum FNV-1a كل 300 تكة',
    status: 'confirmed',
    labelAr: 'مؤكد ومطبق',
    evidenceAr: 'جدولة الأوامر عبر CommandBus والتحقق الرياضي المستمر لبصمة الكيانات.',
    impactAr: 'إعادة حتمية كاملة للمعارك بأحجام ملفات لا تتجاوز عشرات الكيلوبايتات.'
  },
  {
    item: 'حلقة الـ 14 خطوة + Double Buffer Interpolation (120 FPS)',
    status: 'confirmed',
    labelAr: 'مؤكد ومطبق',
    evidenceAr: 'استيفاء alpha بين prevX/prevY/prevAngle والحالة الحالية في خيط العرض.',
    impactAr: 'ثبات معدل 120 FPS وسلاسة بصرية فائقة دون التأثير على حتمية الفيزياء.'
  },
  {
    item: 'Bidirectional A* + SpatialGrid خالي من GC',
    status: 'confirmed',
    labelAr: 'مؤكد ومطبق',
    evidenceAr: 'تطبيق البحث ثنائي الاتجاه مع مكونات الترابط وإعادة استخدام مصفوفات TypedArrays.',
    impactAr: 'تقليص العقد المفحوصة وتسريع استعلامات التصادم والانفجار.'
  },
  {
    item: 'LogicBoolean AST (Compile Once) + @memory',
    status: 'confirmed',
    labelAr: 'مؤكد ومطبق',
    evidenceAr: 'مُجمّع Tokenizer + Recursive Descent AST ينفذ الشروط على ذاكرة كل وحدة.',
    impactAr: 'تمهيد مباشر لسلوكيات الوحدات الآلية والذكاء الاصطناعي التكتيكي.'
  },
  {
    item: 'مظلل صبغ الفرق (pureGreenTeamColor / hueShift / hueAdd)',
    status: 'confirmed',
    labelAr: 'مؤكد ومطبق',
    evidenceAr: 'معادلات تلوين القناع الأخضر وتحويل HSL لتوحيد الأصول بين الفصائل.',
    impactAr: 'توفير الذاكرة الرسومية وسهولة إضافة فصائل جديدة دون مضاعفة الأصول.'
  },
  {
    item: 'ذكاء اصطناعي قائم على الأولويات والقواعد (Rule/Priority AI)',
    status: 'analysis',
    labelAr: 'مرجّح للمرحلة القادمة',
    evidenceAr: 'استخدام LogicBoolean وSpatialGrid لتقييم أولويات الهجوم والانسحاب.',
    impactAr: 'سيبنى فوق النواة الحالية في مرحلة القائد الذكي (الإصدارات 11–14).'
  },
  {
    item: 'التحريك العشوائي أو قراءة الحالة غير المستوفاة مباشرة',
    status: 'rejected',
    labelAr: 'مرفوض هندسياً',
    evidenceAr: 'تعديل الحالة خارج CommandBus أو عرض المواقع دون alpha interpolation يسبب تقطيعاً وDesync.',
    impactAr: 'ممنوع معمارياً داخل المحرك لضمان النعومة والحتمية.'
  }
];

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function applyEasing(t: number, mode: EasingMode): number {
  const c = clamp(t, 0, 1);
  if (mode === 'linear') return c;
  if (mode === 'easeIn') return c * c;
  if (mode === 'easeOut') return 1 - (1 - c) * (1 - c);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function getEasingFormulaText(mode: EasingMode): string {
  switch (mode) {
    case 'linear':
      return 'f(t) = t';
    case 'easeIn':
      return 'f(t) = t²';
    case 'easeOut':
      return 'f(t) = 1 - (1 - t)²';
    case 'easeInOut':
      return 'f(t) = t < 0.5 ? 4t³ : 1 - (-2t + 2)³ / 2';
  }
}

export function fnv1aStep(hash: number, value: number): number {
  let h = hash ^ (value | 0);
  h = Math.imul(h, 16777619) >>> 0;
  return h;
}

export function computeEngineChecksum(
  tick: number,
  entities: Iterable<EntityState>,
  projectiles: ReadonlyArray<ProjectileState>
): number {
  let h = 2166136261 >>> 0;
  h = fnv1aStep(h, tick);

  // Code-unit comparison: localeCompare depends on the host locale and would
  // make checksums diverge between peers running with different settings.
  const sortedEntities = Array.from(entities).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (let i = 0; i < sortedEntities.length; i++) {
    const e = sortedEntities[i];
    for (let j = 0; j < e.id.length; j++) {
      h = fnv1aStep(h, e.id.charCodeAt(j));
    }
    h = fnv1aStep(h, Math.round(e.x * 100));
    h = fnv1aStep(h, Math.round(e.y * 100));
    h = fnv1aStep(h, Math.round(e.angle * 1000));
    h = fnv1aStep(h, Math.round((e.hp ?? 100) * 10));
    h = fnv1aStep(h, Math.round(e.buildProgress * 1000));
    h = fnv1aStep(h, e.isMoving ? 1 : 0);
  }
  h = fnv1aStep(h, sortedEntities.length);
  h = fnv1aStep(h, projectiles.length);
  for (let i = 0; i < projectiles.length; i++) {
    const p = projectiles[i];
    h = fnv1aStep(h, Math.round(p.x * 100));
    h = fnv1aStep(h, Math.round(p.y * 100));
    h = fnv1aStep(h, Math.round(p.progress * 1000));
  }
  return h >>> 0;
}

export function formatChecksumHex(hash: number): string {
  return '0x' + (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0');
  return {
    r: parseInt(full.slice(0, 2), 16) || 99,
    g: parseInt(full.slice(2, 4), 16) || 199,
    b: parseInt(full.slice(4, 6), 16) || 214
  };
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number): number => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
  ];
}

export function applyTeamColorToRgba(
  rgba: Uint8ClampedArray,
  teamHex: string,
  mode: TeamColorShaderMode
): void {
  if (mode === 'plain') return;
  const team = hexToRgb(teamHex);
  const [teamH] = rgbToHsl(team.r, team.g, team.b);

  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] === 0) continue;
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const isGreenMask = g > r * 1.4 && g > b * 1.4;
    if (mode === 'pureGreenTeamColor' && isGreenMask) {
      const lum = g / 255;
      rgba[i] = Math.round(team.r * lum);
      rgba[i + 1] = Math.round(team.g * lum);
      rgba[i + 2] = Math.round(team.b * lum);
    } else if (mode === 'hueShiftTeamColor' && isGreenMask) {
      const [, s, l] = rgbToHsl(r, g, b);
      const [nr, ng, nb] = hslToRgb(teamH, Math.min(1, s * 0.85), l * 0.9);
      rgba[i] = nr;
      rgba[i + 1] = ng;
      rgba[i + 2] = nb;
    } else if (mode === 'hueAddTeamColor') {
      const factor = isGreenMask ? 0.8 : 0.16;
      rgba[i] = Math.min(255, Math.round(r * (1 - factor) + team.r * factor));
      rgba[i + 1] = Math.min(255, Math.round(g * (1 - factor) + team.g * factor));
      rgba[i + 2] = Math.min(255, Math.round(b * (1 - factor) + team.b * factor));
    }
  }
}

export function computeSpatialGridMetrics(
  cols: number,
  rows: number,
  cellSize: number,
  unitsCount: number
): {
  totalCells: number;
  spatialOps: number;
  bruteForceOps: number;
  speedup: number;
  memoryBytes: number;
} {
  const cs = Math.max(1, cellSize);
  const totalCells = Math.ceil(cols / cs) * Math.ceil(rows / cs);
  const avgPerCell = Math.max(1, unitsCount / Math.max(1, totalCells));
  const spatialOps = Math.round(unitsCount * (1 + avgPerCell * 4));
  const bruteForceOps = Math.round((unitsCount * Math.max(0, unitsCount - 1)) / 2);
  const speedup = Number((bruteForceOps / Math.max(1, spatialOps)).toFixed(1));
  return {
    totalCells,
    spatialOps,
    bruteForceOps,
    speedup,
    memoryBytes: cols * rows
  };
}

export function computePathBarrierFrames(
  unitsCount: number,
  exploredNodes: number,
  workerCount: number
): number {
  const batchRequests = Math.ceil(unitsCount * 0.25);
  const nodesWork = batchRequests * Math.max(1, exploredNodes);
  const capacityPerFrame = Math.max(1, workerCount) * 650;
  return Math.max(0, Math.ceil(nodesWork / capacityPerFrame) - 1);
}
