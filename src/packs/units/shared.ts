import { ActorPack, ActorTemplate, UnitAbilityDef, UnitCombatBehavior, UnitIdentitySpec } from '../../core/types';
import templatesJson from '../../../content/config/unit_templates.json';

/**
 * القوالب الأساسية للوحدات.
 * لتعديل قيم القوالب الافتراضية (سرعة/دوران/حجم/نصف قطر): عدّل
 *   content/config/unit_templates.json
 * لتعديل وحدة محددة (شخصية/آلية): عدّل ملفها في
 *   content/units/<category>/<id>/unit.json
 */

type TemplateName = keyof typeof templatesJson.templates;

export const STUDIO_TEMPLATES: Record<string, ActorTemplate> = templatesJson.templates as unknown as Record<string, ActorTemplate>;

export interface DefineUnitMeta {
  behavior?: UnitCombatBehavior;
  identity?: UnitIdentitySpec;
}

export function defineUnit(
  id: string,
  label: string,
  templateName: TemplateName,
  overrides: Partial<ActorTemplate>,
  ability: UnitAbilityDef,
  svg: string,
  meta?: DefineUnitMeta
): ActorPack {
  const base = STUDIO_TEMPLATES[templateName] ?? STUDIO_TEMPLATES._person;
  return {
    id,
    label,
    extends: templateName as string,
    ...base,
    ...overrides,
    ability,
    svg,
    ...(meta?.behavior ? { behavior: meta.behavior } : {}),
    ...(meta?.identity ? { identity: meta.identity } : {})
  };
}
