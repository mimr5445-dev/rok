import { useEffect, useState } from 'react';
import { Box, Volume2, X } from 'lucide-react';
import { ActorPack } from '../core/types';
import { getExplosionProfile } from '../packs/explosions';
import { SUPPORTED_3D_ACTOR_IDS } from '../renderer3d/unit3dModels';

interface UnitIdentityModalProps {
  actor: ActorPack | null;
  onClose: () => void;
  onOpen3DView?: (actorId: string) => void;
}

function domainLabelAr(domain: ActorPack['domain']): string {
  if (domain === 'land') return 'بري';
  if (domain === 'sea') return 'بحري';
  return 'جوي';
}

export function UnitIdentityModal({ actor, onClose, onOpen3DView }: UnitIdentityModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [actor?.id]);

  useEffect(() => {
    if (!actor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [actor, onClose]);

  if (!actor) return null;

  const identity = actor.identity;
  const explosion = identity ? getExplosionProfile(identity.explosionProfileId) : undefined;

  return (
    <div
      id="unitIdentityModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unit-identity-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        dir="rtl"
        className="w-full max-w-4xl max-h-[90dvh] flex flex-col bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden"
      >
        {/* الرأس: عنوان مباشر وبيانات وصفية مفصولة بنقطة */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 space-y-1">
            <h2 id="unit-identity-title" className="text-lg font-bold text-slate-50 truncate">
              {actor.label}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
              {identity?.codeName && (
                <span dir="ltr" className="font-mono text-sky-300 tabular-nums">
                  {identity.codeName}
                </span>
              )}
              {identity?.codeName && <span aria-hidden="true">·</span>}
              <span>النطاق: {domainLabelAr(actor.domain)}</span>
              {actor.ability && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>القدرة: {actor.ability.label}</span>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpen3DView && SUPPORTED_3D_ACTOR_IDS.has(actor.id) && (
              <button
                type="button"
                id="identityOpen3DBtn"
                onClick={() => {
                  onClose();
                  onOpen3DView(actor.id);
                }}
                className="min-h-[40px] px-3 rounded-lg bg-[#163840] hover:bg-[#1e4c57] border border-[#63c7d6] text-[#c7f0f7] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Box className="w-4 h-4 text-[#63c7d6]" />
                <span>معاينة 3D تفاعلية</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق بطاقة الهوية"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* المحتوى */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* صورة البطاقة المرجعية */}
          {identity?.referenceCard && (
            <div className="rounded-lg border border-slate-800 bg-slate-950 overflow-hidden">
              {!imgFailed ? (
                <img
                  src={identity.referenceCard}
                  alt={`بطاقة الهوية المرجعية للوحدة ${actor.label}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full max-h-[340px] object-contain bg-slate-950 block mx-auto"
                />
              ) : (
                <div className="h-44 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs p-4">
                  <span className="font-semibold text-slate-200">{actor.label}</span>
                  <span>تعذر تحميل صورة البطاقة المرجعية</span>
                </div>
              )}
            </div>
          )}

          {/* المحاور الأربعة المنظمة */}
          {identity ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                <h3 className="text-xs font-semibold text-sky-300">01. المظهر والتمويه</h3>
                <p className="text-sm text-slate-200 leading-relaxed">{identity.profileSpec}</p>
              </div>

              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                <h3 className="text-xs font-semibold text-amber-300">02. التسليح والذخيرة</h3>
                <p className="text-sm text-slate-200 leading-relaxed">{identity.armamentSpec}</p>
              </div>

              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                <h3 className="text-xs font-semibold text-emerald-300">03. سلوك الاشتباك</h3>
                <p className="text-sm text-slate-200 leading-relaxed">{identity.combatBehaviorSpec}</p>
              </div>

              <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                <h3 className="text-xs font-semibold text-orange-300">04. بصمة الانفجار والتأثير</h3>
                <p className="text-sm text-slate-200 leading-relaxed">{identity.impactSpec}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">هذه الوحدة لا تحتوي على ملف بطاقة هوية مفصل.</p>
          )}

          {/* ربط بصمة الانفجار ومجلد الأصوات */}
          {identity && (
            <div className="pt-4 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-300">ملف الانفجار المرتبط</div>
                {explosion ? (
                  <div className="text-slate-400 space-y-1">
                    <div className="text-slate-200 font-medium">{explosion.label}</div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
                      <span>نصف القطر: {explosion.baseRadius}</span>
                      <span aria-hidden="true">·</span>
                      <span>حلقات الصدمة: {explosion.shockwaveRings}</span>
                      <span aria-hidden="true">·</span>
                      <span>أشعة التشظي: {explosion.shrapnelRayCount}</span>
                      <span aria-hidden="true">·</span>
                      <span>حفر أرضية: {explosion.leavesCrater ? 'نعم' : 'لا'}</span>
                    </div>
                    <div dir="ltr" className="font-mono text-slate-500">
                      content/explosions/{explosion.id}/explosion.json
                    </div>
                  </div>
                ) : (
                  <div dir="ltr" className="font-mono text-slate-400">
                    {identity.explosionProfileId}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold text-slate-300 inline-flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>مجلد الأصوات المخصص للوحدة</span>
                </div>
                <div className="text-slate-400 space-y-1">
                  <div dir="ltr" className="font-mono text-sky-300 break-all">
                    {identity.soundFolder}
                  </div>
                  <div>
                    يدعم ملفات الحركة (<span dir="ltr" className="font-mono">move</span>) والإطلاق (
                    <span dir="ltr" className="font-mono">fire</span>) والانفجار (
                    <span dir="ltr" className="font-mono">impact</span>).
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
