# الشخصيات والوحدات (Characters / Units)

كل شخصية أو آلية أو وحدة لها **مجلد خاص** هنا.

## البنية
```
content/units/
  infantry/                    # المشاة / الشخصيات
    yemeni_combatant/
      unit.json                # ← ملف الشخصية (عدّل هذا)
      icon.svg                 #    أيقونة SVG (نسخة مريحة للتحرير)
  vehicles/                    # الآليات والمركبات
    technical_pickup/
    ...
  naval/                       # الوحدات البحرية
  air/                         # الوحدات الجوية
  buildings/                   # المباني (فارغ حالياً)
  index.json                   # فهرس كل الوحدات
```

## كيف تعدّل شخصية/آلية
افتح `content/units/<category>/<id>/unit.json`. ستجد داخله:
- `label` — الاسم الظاهر
- `speed` — السرعة (وحدات/ثانية)
- `turnRate` — سرعة الدوران
- `scale` / `radius` — الحجم ونصف قطر الاصطدام
- `ability` — السلاح/القدرة (نوع الهجوم، المدى، اللون، الاسم)
- `identity` — الهوية (الاسم الرمزي، المواصفات، بروفايل الانفجار، مجلد الصوت)
- `behavior` — سلوك خاص (مثل `kamikaze` أو `carrier_sortie`)
- `svg` — أيقونة الوحدة (SVG) — يمكنك استبدالها بالكامل

## كيف تستبدل أيقونة الوحدة
- الخيار الأسهل: استبدل `icon.svg` في مجلد الوحدة ثم شغّل:
  ```bash
  node scripts/sync-unit-icons.mjs
  ```
- أو عدّل حقل `svg` داخل `unit.json` مباشرة.

## كيف تضيف وحدة جديدة
1. انسخ مجلد وحدة موجودة مشابهة.
2. غيّر الاسم والمعرّف `id` والحقول.
3. أضف الاستيراد والتسجيل في الملف المناسب:
   - مشاة: `src/packs/units/infantry.ts`
   - آليات: `src/packs/units/vehicles.ts`
   - بحرية: `src/packs/units/naval.ts`
   - جوية: `src/packs/units/air.ts`
4. (اختياري) أضف بروفايل انفجار جديد في `content/config/explosion_profiles.json`.

> ملاحظة: مخطط `unit.json` متوافق مع محمّل المحتوى في `src/content/schema.ts`.
