import {
  geoCentroid,
  geoGraticule10,
  geoMercator,
  geoPath,
  GeoPermissibleObjects,
  GeoProjection
} from 'd3-geo';
import * as countriesNs from 'i18n-iso-countries';
import arLocale from 'i18n-iso-countries/langs/ar.json';
import enLocale from 'i18n-iso-countries/langs/en.json';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-50m.json';
import { GeoRegionItem, MapPack, MapZoneDef, NavCell, Point } from '../core/types';
import { applyWorldNavCorridors } from './worldGeoCorridors';
import {
  createHitTester,
  extractProjectedPolygons,
  rasterizeLandNavGrid,
  rewindGeoJsonForD3,
  slugifyGeoId
} from './worldGeoGeometry';
import { WORLD_LIVE_MAP_ID } from './worldMapIds';
import { createWorldProjection } from './worldWarRoomProjection';

export { applyWorldNavCorridors, createWorldProjection, rewindGeoJsonForD3 };

export const WORLD_WAR_ROOM_IMAGE_URL =
  '/assets/aistudio/World_map_war_room_background_1795d806_7f6c7b6f.jpg';

const countries = ((countriesNs as unknown as { default?: typeof countriesNs }).default ??
  countriesNs) as typeof countriesNs;

countries.registerLocale(arLocale as countriesNs.LocaleData);
countries.registerLocale(enLocale as countriesNs.LocaleData);

const adm1Cache = new Map<string, GeoJSON.FeatureCollection>();

async function fetchWithTimeout(url: string, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    globalThis.clearTimeout(timer);
  }
}

function stripWesternWrappedChukotka(f: GeoJSON.Feature): GeoJSON.Feature {
  if (f.geometry?.type !== 'MultiPolygon') return f;
  const filtered = f.geometry.coordinates.filter((poly) => {
    const outer = poly[0];
    if (!outer || outer.length === 0) return false;
    let maxLon = -Infinity;
    for (const pt of outer) {
      if (pt[0] > maxLon) maxLon = pt[0];
    }
    return maxLon >= -160;
  });
  return {
    ...f,
    geometry: {
      ...f.geometry,
      coordinates: filtered.length > 0 ? filtered : f.geometry.coordinates
    }
  };
}

function polygonSignedAreaPx(poly: Point[]): number {
  let sum = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    sum += (poly[j].x + poly[i].x) * (poly[j].y - poly[i].y);
  }
  return Math.abs(sum) * 0.5;
}

function filterLeftWrappedPolygons(iso3: string | undefined, polygons: Point[][], mapWidth: number): Point[][] {
  if (iso3 !== 'RUS') return polygons;
  // Exclude far-west antimeridian Chukotka fragments (< 140px on 1920px map) when eastern Eurasia is present
  const easternThreshold = mapWidth * 0.45;
  const hasEast = polygons.some((p) => p.some((pt) => pt.x > easternThreshold));
  if (!hasEast) return polygons;
  const leftCutoff = mapWidth * 0.075;
  return polygons.filter((p) => p.some((pt) => pt.x > leftCutoff));
}

interface WorldGeometry {
  width: number;
  height: number;
  cellSize: number;
  projection: GeoProjection;
  regions: Record<string, GeoRegionItem>;
  zones: Record<string, MapZoneDef>;
  anchors: Record<string, Point & { label?: string }>;
  cols: number;
  rows: number;
  navGrid: NavCell[];
  hitTest: (pt: Point) => string | null;
}

let cachedWorldGeometry: WorldGeometry | null = null;
let cachedWorldPack: MapPack | null = null;

function getWorldGeometry(): WorldGeometry {
  if (cachedWorldGeometry) return cachedWorldGeometry;

  const width = 1920;
  const height = 1080;
  const cellSize = 4;

  const topo = worldAtlas as any;
  const countriesFc = feature(topo, topo.objects.countries) as unknown as GeoJSON.FeatureCollection;
  const landGeom = feature(topo, topo.objects.land) as unknown as GeoPermissibleObjects;
  const projection = createWorldProjection(width, height);
  const pathGen = geoPath(projection);

  const regions: Record<string, GeoRegionItem> = {};
  const primaryAreaByRegion = new Map<string, number>();
  const zones: Record<string, MapZoneDef> = {};
  const anchors: Record<string, Point & { label?: string }> = {};
  const regionIds: string[] = [];

  const normalizedFeatures = countriesFc.features.map((f, i) => {
    const rawId = f.id !== undefined ? String(f.id).padStart(3, '0') : '';
    const enName = (f.properties?.name as string) || `Country_${i}`;
    const a2 = rawId ? countries.numericToAlpha2(rawId) : undefined;
    const iso3 = a2 ? countries.alpha2ToAlpha3(a2) : countries.getAlpha3Code(enName, 'en');
    return iso3 === 'RUS' ? stripWesternWrappedChukotka(f) : f;
  });

  normalizedFeatures.forEach((f, i) => {
    const rawId = f.id !== undefined ? String(f.id).padStart(3, '0') : '';
    const enName = (f.properties?.name as string) || `Country_${i}`;
    const a2 = rawId ? countries.numericToAlpha2(rawId) : undefined;
    const iso3 = a2 ? countries.alpha2ToAlpha3(a2) : countries.getAlpha3Code(enName, 'en');
    const arName = iso3 ? countries.getName(iso3, 'ar') : undefined;
    const regId = iso3 || slugifyGeoId(enName);
    regionIds.push(regId);

    const cent = pathGen.centroid(f);
    const b = pathGen.bounds(f);
    const rawPolygons = f.geometry ? extractProjectedPolygons(f.geometry, projection, width, height) : [];
    const polygons = filterLeftWrappedPolygons(iso3, rawPolygons, width);

    if (Number.isFinite(cent[0]) && Number.isFinite(cent[1])) {
      let featureArea = 0;
      let largestPoly = polygons[0];
      let largestPolyArea = -1;
      for (const poly of polygons) {
        const a = polygonSignedAreaPx(poly);
        featureArea += a;
        if (a > largestPolyArea) {
          largestPolyArea = a;
          largestPoly = poly;
        }
      }

      const existing = regions[regId];
      if (!existing) {
        primaryAreaByRegion.set(regId, featureArea);
        regions[regId] = {
          id: regId,
          iso3,
          name: enName,
          nameAr: arName,
          center: { x: cent[0], y: cent[1] },
          bounds: { minX: b[0][0], minY: b[0][1], maxX: b[1][0], maxY: b[1][1] },
          polygons
        };
        anchors[regId] = { x: Math.round(cent[0]), y: Math.round(cent[1]), label: arName ?? enName };
        if (largestPoly) {
          zones[regId] = { id: regId, label: arName ?? enName, polygon: largestPoly };
        }
      } else {
        existing.polygons.push(...polygons);
        existing.bounds = {
          minX: Math.min(existing.bounds.minX, b[0][0]),
          minY: Math.min(existing.bounds.minY, b[0][1]),
          maxX: Math.max(existing.bounds.maxX, b[1][0]),
          maxY: Math.max(existing.bounds.maxY, b[1][1])
        };
        if (featureArea > (primaryAreaByRegion.get(regId) ?? 0)) {
          primaryAreaByRegion.set(regId, featureArea);
          existing.center = { x: cent[0], y: cent[1] };
          anchors[regId] = { x: Math.round(cent[0]), y: Math.round(cent[1]), label: arName ?? enName };
          if (largestPoly) {
            zones[regId] = { id: regId, label: arName ?? enName, polygon: largestPoly };
          }
        }
      }
    }
  });

  // مراسي بحرية واستراتيجية عالمية (تبقى للتحرير والسيناريوهات، ولا تُرسم أسماؤها افتراضياً)
  const strategicPoints: Array<[string, string, [number, number]]> = [
    ['suez_canal', 'قناة السويس', [32.3, 30.5]],
    ['bab_el_mandeb', 'باب المندب', [43.3, 12.6]],
    ['strait_of_hormuz', 'مضيق هرمز', [56.3, 26.6]],
    ['gibraltar', 'جبل طارق', [-5.6, 35.9]],
    ['bosphorus', 'مضيق البوسفور', [29.1, 41.1]],
    ['panama_canal', 'قناة بنما', [-79.7, 9.1]],
    ['malacca_strait', 'مضيق ملقا', [101.8, 2.2]],
    ['arabian_sea', 'بحر العرب', [63.0, 15.0]],
    ['mediterranean', 'البحر المتوسط', [18.0, 35.0]],
    ['red_sea', 'البحر الأحمر', [38.5, 20.5]],
    ['persian_gulf', 'الخليج العربي', [52.0, 26.5]],
    ['black_sea', 'البحر الأسود', [34.0, 43.0]],
    ['riyadh', 'الرياض', [46.7, 24.7]],
    ['cairo', 'القاهرة', [31.2, 30.0]]
  ];
  for (const [anchorId, label, ll] of strategicPoints) {
    const p = projection(ll);
    if (p) anchors[anchorId] = { x: Math.round(p[0]), y: Math.round(p[1]), label };
  }

  // شبكة الملاحة الحقيقية لكل اليابسة والبحار والممرات المائية (يابسة=0، بحر=1، قناة/جسر مشترك=3)
  const { cols, rows, navGrid } = rasterizeLandNavGrid(landGeom, projection, width, height, cellSize);
  applyWorldNavCorridors(navGrid, cols, rows, projection, cellSize);

  const hitTest = createHitTester(normalizedFeatures, regionIds, projection, width, height);

  cachedWorldGeometry = {
    width,
    height,
    cellSize,
    projection,
    regions,
    zones,
    anchors,
    cols,
    rows,
    navGrid,
    hitTest
  };
  return cachedWorldGeometry;
}

/** خريطة العالم التفاعلية الأساسية الوحيدة المبنية على لوحة غرفة العمليات عالية الدقة. */
export function buildWorldMapPack(): MapPack {
  if (cachedWorldPack) return cachedWorldPack;

  const geo = getWorldGeometry();
  const pack: MapPack = {
    id: WORLD_LIVE_MAP_ID,
    title: 'خريطة العالم التفاعلية',
    kind: 'geopolitical',
    width: geo.width,
    height: geo.height,
    cellSize: geo.cellSize,
    cols: geo.cols,
    rows: geo.rows,
    navGrid: geo.navGrid,
    svgOrUrl: WORLD_WAR_ROOM_IMAGE_URL,
    unitScaleMultiplier: 0.32,
    anchors: geo.anchors,
    zones: geo.zones,
    geoLevel: 'world',
    regions: geo.regions,
    hitTest: geo.hitTest
  };
  cachedWorldPack = pack;
  return pack;
}

async function fetchAdm1GeoJson(iso3: string): Promise<GeoJSON.FeatureCollection> {
  if (adm1Cache.has(iso3)) return adm1Cache.get(iso3)!;

  // المحاولة 1: خادم media.githubusercontent.com مباشرة (يدعم Git LFS و CORS ويعيد GeoJSON فعلي)
  const directUrl = `https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/${iso3}/ADM1/geoBoundaries-${iso3}-ADM1_simplified.geojson`;
  try {
    const res = await fetchWithTimeout(directUrl, 4500);
    if (res.ok) {
      const json = (await res.json()) as GeoJSON.FeatureCollection;
      if (json?.features?.length) {
        adm1Cache.set(iso3, json);
        return json;
      }
    }
  } catch {
    // متابعة للبديل
  }

  // المحاولة 2: API الرسمي لـ geoBoundaries مع تحويل github raw إلى media.githubusercontent لدعم CORS
  try {
    const metaRes = await fetchWithTimeout(`https://www.geoboundaries.org/api/current/gbOpen/${iso3}/ADM1/`, 4500);
    if (metaRes.ok) {
      const meta = await metaRes.json();
      const rawGjUrl: string | undefined = meta?.simplifiedGeometryGeoJSON || meta?.gjDownloadURL;
      const gjUrl = rawGjUrl?.replace(
        /^https:\/\/github\.com\/([^/]+\/[^/]+)\/raw\//,
        'https://media.githubusercontent.com/media/$1/'
      );
      if (gjUrl) {
        const gjRes = await fetchWithTimeout(gjUrl, 5000);
        if (gjRes.ok) {
          const json = (await gjRes.json()) as GeoJSON.FeatureCollection;
          if (json?.features?.length) {
            adm1Cache.set(iso3, json);
            return json;
          }
        }
      }
    }
  } catch {
    // متابعة للبديل المحلي
  }

  // البديل المضمون (للدول الصغيرة جدًا أو دون اتصال): استخدام حدود الدولة نفسها من world-atlas
  const topo = worldAtlas as any;
  const countriesFc = feature(topo, topo.objects.countries) as unknown as GeoJSON.FeatureCollection;
  const match = countriesFc.features.find((f) => {
    const rawId = f.id !== undefined ? String(f.id).padStart(3, '0') : '';
    const a2 = rawId ? countries.numericToAlpha2(rawId) : undefined;
    return (a2 ? countries.alpha2ToAlpha3(a2) : '') === iso3;
  });
  const safeMatch = match && iso3 === 'RUS' ? stripWesternWrappedChukotka(match) : match;
  return {
    type: 'FeatureCollection',
    features: safeMatch ? [safeMatch] : []
  };
}

export async function buildCountryProvincesMapPack(iso3: string, displayTitle: string): Promise<MapPack> {
  const width = 1200;
  const height = 800;
  const cellSize = 5;

  const rawFc = await fetchAdm1GeoJson(iso3);
  if (!rawFc.features.length) {
    throw new Error(`تعذر العثور على حدود المحافظات للدولة ${iso3}`);
  }
  const fc = rewindGeoJsonForD3(rawFc);

  const [cLon] = geoCentroid(fc);
  const safeLon = Number.isFinite(cLon) ? cLon : 0;
  const projection = geoMercator()
    .rotate([-safeLon, 0])
    .fitExtent(
      [
        [65, 65],
        [width - 65, height - 65]
      ],
      fc
    );

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(width / 2, height / 2, 60, width / 2, height / 2, width * 0.7);
  grad.addColorStop(0, '#0d223a');
  grad.addColorStop(1, '#061221');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const pathGen = geoPath(projection, ctx);

  ctx.beginPath();
  pathGen(geoGraticule10());
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const regions: Record<string, GeoRegionItem> = {};
  const zones: Record<string, MapZoneDef> = {};
  const anchors: Record<string, Point & { label?: string }> = {};
  const regionIds: string[] = [];
  const usedIds = new Set<string>();

  const palette = ['#1b2b3e', '#203247', '#182637', '#24384f'];

  const labelCandidates: Array<{ name: string; x: number; y: number; area: number }> = [];

  fc.features.forEach((f, idx) => {
    const rawName = (f.properties?.shapeName as string) || (f.properties?.name as string) || `Province ${idx + 1}`;
    let id = slugifyGeoId(rawName);
    while (usedIds.has(id)) id = `${id}_${idx}`;
    usedIds.add(id);
    regionIds.push(id);

    ctx.beginPath();
    pathGen(f);
    ctx.fillStyle = palette[idx % palette.length];
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const cent = pathGen.centroid(f);
    const b = pathGen.bounds(f);
    const polygons = f.geometry ? extractProjectedPolygons(f.geometry, projection, width, height) : [];

    if (Number.isFinite(cent[0]) && Number.isFinite(cent[1])) {
      regions[id] = {
        id,
        name: rawName,
        center: { x: cent[0], y: cent[1] },
        bounds: { minX: b[0][0], minY: b[0][1], maxX: b[1][0], maxY: b[1][1] },
        polygons
      };
      anchors[id] = { x: Math.round(cent[0]), y: Math.round(cent[1]), label: rawName };
      if (polygons[0]) {
        zones[id] = { id, label: rawName, polygon: polygons[0] };
      }

      const area = Math.max(0, (b[1][0] - b[0][0]) * (b[1][1] - b[0][1]));
      labelCandidates.push({ name: rawName, x: cent[0], y: cent[1] + 15, area });
    }
  });

  // رسم أسماء المحافظات بترتيب المساحة تنازلياً مع منع التداخل البصري
  labelCandidates.sort((a, b) => b.area - a.area);
  ctx.font = '600 11px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  for (const cand of labelCandidates) {
    if (cand.area < 420) continue;
    const textW = Math.min(140, ctx.measureText(cand.name).width + 10);
    const box = {
      x1: cand.x - textW / 2,
      y1: cand.y - 8,
      x2: cand.x + textW / 2,
      y2: cand.y + 8
    };
    const collides = placedBoxes.some(
      (pb) => !(box.x2 < pb.x1 || box.x1 > pb.x2 || box.y2 < pb.y1 || box.y1 > pb.y2)
    );
    if (collides) continue;
    placedBoxes.push(box);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = 'rgba(6, 18, 33, 0.9)';
    ctx.strokeText(cand.name, cand.x, cand.y);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
    ctx.fillText(cand.name, cand.x, cand.y);
  }

  const { cols, rows, navGrid } = rasterizeLandNavGrid(fc, projection, width, height, cellSize);
  const hitTest = createHitTester(fc.features, regionIds, projection, width, height);

  return {
    id: `country_${iso3.toLowerCase()}`,
    title: `${displayTitle} — المحافظات`,
    kind: 'geopolitical',
    width,
    height,
    cellSize,
    cols,
    rows,
    navGrid,
    svgOrUrl: canvas.toDataURL('image/png'),
    unitScaleMultiplier: 0.55,
    anchors,
    zones,
    geoLevel: 'country',
    countryIso3: iso3,
    regions,
    hitTest
  };
}
