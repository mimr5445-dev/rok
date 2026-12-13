#!/usr/bin/env node
/**
 * يزامن أيقونات الوحدات:
 * - إذا عدّلت icon.svg => ينسخها إلى الحقل svg داخل unit.json
 * - إذا عدّلت svg داخل unit.json => يكتبها إلى icon.svg
 *
 * الاستخدام:
 *   node scripts/sync-unit-icons.mjs          # icon.svg -> unit.json (الافتراضي)
 *   node scripts/sync-unit-icons.mjs --reverse # unit.json -> icon.svg
 */
import fs from 'fs';
import path from 'path';

const reverse = process.argv.includes('--reverse');
const base = path.resolve('content/units');
let count = 0;

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) { walk(full); continue; }
  }
}

function processDir(dir) {
  const jsonPath = path.join(dir, 'unit.json');
  const svgPath = path.join(dir, 'icon.svg');
  if (!fs.existsSync(jsonPath)) return;
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

  if (reverse) {
    if (typeof data.svg === 'string' && data.svg.trim()) {
      fs.writeFileSync(svgPath, data.svg.trim() + '\n', 'utf8');
      count++;
      console.log('unit.json -> icon.svg:', path.relative(base, dir) || '.');
    }
  } else {
    if (fs.existsSync(svgPath)) {
      const svg = fs.readFileSync(svgPath, 'utf8').trim();
      if (svg && svg !== data.svg) {
        data.svg = svg;
        fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
        count++;
        console.log('icon.svg -> unit.json:', path.relative(base, dir) || '.');
      }
    } else if (typeof data.svg === 'string' && data.svg.trim()) {
      fs.writeFileSync(svgPath, data.svg.trim() + '\n', 'utf8');
      count++;
      console.log('unit.json -> icon.svg (created):', path.relative(base, dir) || '.');
    }
  }
}

function walkDirs(dir) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (!fs.statSync(full).isDirectory()) continue;
    processDir(full);
    walkDirs(full);
  }
}

walkDirs(base);
console.log(`Done. ${count} file(s) updated.`);
