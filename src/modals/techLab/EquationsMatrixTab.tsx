import React, { useState } from 'react';
import {
  ARCHITECTURAL_EVIDENCE_MATRIX,
  EquationCatalogEntry,
  TECH_EQUATIONS_CATALOG
} from '../../tech/equations';

type CategoryFilter = 'all' | EquationCatalogEntry['category'];

const CATEGORY_LABELS: Record<CategoryFilter, string> = {
  all: 'الكل',
  simulation: 'المحاكاة والتزامن',
  animation: 'الأنميشن 120 FPS',
  shader: 'مظلل الفرق',
  pathfinding: 'الملاحة والشبكة',
  logic: 'منطق الوحدات AST'
};

export function EquationsMatrixTab() {
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const visibleEquations = TECH_EQUATIONS_CATALOG.filter(
    (eq) => filter === 'all' || eq.category === filter
  );

  return (
    <div className="space-y-5 text-xs">
      <div className="bg-[#111a1e] border border-[#213138] rounded-lg p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#edf3f5]">كتالوج المعادلات الرياضية والفيزيائية</h3>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(CATEGORY_LABELS) as CategoryFilter[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`min-h-[32px] px-2.5 rounded-md border ${
                  filter === cat
                    ? 'bg-[#163840] border-[#63c7d6] text-[#c7f0f7]'
                    : 'bg-[#152024] border-[#213138] text-[#94a8b0]'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {visibleEquations.map((eq) => (
            <div key={eq.id} className="bg-[#152024] border border-[#213138] rounded-md p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#edf3f5]">{eq.titleAr}</span>
                <span className="px-2 py-0.5 rounded bg-[#163840] text-[#63c7d6] text-[10px] shrink-0">
                  {CATEGORY_LABELS[eq.category]}
                </span>
              </div>
              <code
                dir="ltr"
                className="block bg-[#0c1214] border border-[#213138] rounded px-2.5 py-1.5 font-mono text-[11px] text-[#87d69b] overflow-x-auto"
              >
                {eq.formula}
              </code>
              <p className="text-[11px] text-[#94a8b0] leading-relaxed">{eq.descriptionAr}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-[#111a1e] border border-[#213138] rounded-lg p-3 space-y-2.5">
        <h3 className="text-sm font-bold text-[#edf3f5]">مصفوفة التحقق الهندسي والأدلة المعمارية</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-[#38515c] text-[#94a8b0]">
                <th className="py-2 px-2">المكوّن المعماري</th>
                <th className="py-2 px-2">الحالة</th>
                <th className="py-2 px-2">الدليل الهندسي</th>
                <th className="py-2 px-2">الأثر التطبيقي</th>
              </tr>
            </thead>
            <tbody>
              {ARCHITECTURAL_EVIDENCE_MATRIX.map((row) => {
                const statusBadge =
                  row.status === 'confirmed'
                    ? 'bg-[#87d69b]/15 text-[#87d69b] border-[#87d69b]/40'
                    : row.status === 'analysis'
                      ? 'bg-[#e8b954]/15 text-[#e8b954] border-[#e8b954]/40'
                      : 'bg-[#f27474]/15 text-[#f27474] border-[#f27474]/40';
                return (
                  <tr key={row.item} className="border-b border-[#213138] last:border-0">
                    <td className="py-2 px-2 font-semibold text-[#edf3f5]">{row.item}</td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${statusBadge}`}>
                        {row.labelAr}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-[#94a8b0]">{row.evidenceAr}</td>
                    <td className="py-2 px-2 text-[#edf3f5]/90">{row.impactAr}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
