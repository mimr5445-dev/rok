# الأصوات (Sounds)

هذا المجلد هو المكان الوحيد للأصوات في المشروع.

## الملف الذي تعدّله
- **`content/sounds/manifest.json`** — هذا هو "ملف الأصوات" الرئيسي.
  - يربط كل اسم حدث صوتي (مثل `explosion` أو `move_order`) بملف/ملفات صوتية.
  - لتغيير صوت: استبدل الملف الصوتي أو غيّر المسار داخل `manifest.json`.

## كيف تستبدل صوتاً بمقطع صوتي من عندك
1. ضع ملف الصوت داخل هذا المجلد (أو مجلد فرعي مثل `weapons/` أو `custom/`).
   - الصيغ المدعومة: `.ogg` (مفضّل) أو `.mp3` أو `.wav`
2. افتح `content/sounds/manifest.json` وعدّل الحدث المطلوب. مثال:
   ```json
   "explosion": {
     "files": ["custom/my_explosion.ogg"],
     "volume": 0.9,
     "fallbackSynthId": "explosion"
   }
   ```
3. أعد بناء المشروع: `bun run build` (أو شغّل `bun run dev` أثناء التطوير).

## ملاحظات مهمة
- يمكنك وضع أكثر من ملف لنفس الحدث (سيتم اختيار واحد عشوائياً للتنوع):
  `"files": ["weapons/explosion_01.ogg", "weapons/explosion_02.ogg"]`
- `volume`: مستوى الصوت من 0 إلى 1.
- `fallbackSynthId`: صوت احتياطي مولّد برمجياً يُستخدم إذا فشل تحميل الملف.
- أسماء الأحداث التي يفهمها المحرك حالياً:
  `tank.fire`, `explosion`, `missile_launch`, `jet_takeoff`, `cannon_fire`,
  `gunfire_burst`, `artillery_fire`, `torpedo_launch`, `ship_horn`,
  `spawn_pop`, `move_order`, `build_complete`, `alert_ping`, `radar_ping`
- يمكنك أيضاً إسقاط ملف صوتي باسم الحدث مباشرة (مثل `explosion.ogg`) في هذا المجلد وسيكتشفه النظام تلقائياً.

## بنية المجلد
- `manifest.json` — خريطة الأحداث → الملفات (الملف الرئيسي)
- `weapons/` — أصوات الأسلحة والانفجارات
- `vehicles/` — أصوات المركبات
- `naval/` — أصوات بحرية
- `infantry/` — أصوات المشاة
- `system/` — أصوات النظام (تنبيه، بناء، إنزال...)
- `LICENSES.md` — تراخيص الأصوات
