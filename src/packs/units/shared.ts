import { ActorPack, ActorTemplate, UnitAbilityDef, UnitCombatBehavior, UnitIdentitySpec } from '../../core/types';

export const STUDIO_TEMPLATES: Record<string, ActorTemplate> = {
  _person: { domain: 'land', kind: 'person', speed: 24, turnRate: 7, scale: 36, radius: 14 },
  _vehicle: { domain: 'land', kind: 'vehicle', speed: 44, turnRate: 2.2, scale: 46, radius: 20 },
  _ship: { domain: 'sea', kind: 'ship', speed: 32, turnRate: 1.1, scale: 62, radius: 24 },
  _carrier: { domain: 'sea', kind: 'ship', speed: 22, turnRate: 0.75, scale: 98, radius: 38 },
  _sub: { domain: 'sea', kind: 'ship', speed: 28, turnRate: 1.3, scale: 62, radius: 22 },
  _air: { domain: 'air', kind: 'air', speed: 105, turnRate: 2.6, scale: 54, radius: 23 },
  _heli: { domain: 'air', kind: 'air', speed: 72, turnRate: 3.0, scale: 52, radius: 22 },
  _building: { domain: 'land', kind: 'building', speed: 0, turnRate: 0, scale: 60, radius: 26 }
};

export interface DefineUnitMeta {
  behavior?: UnitCombatBehavior;
  identity?: UnitIdentitySpec;
}

export function defineUnit(
  id: string,
  label: string,
  templateName: keyof typeof STUDIO_TEMPLATES,
  overrides: Partial<ActorTemplate>,
  ability: UnitAbilityDef,
  svg: string,
  meta?: DefineUnitMeta
): ActorPack {
  return {
    id,
    label,
    extends: templateName,
    ...STUDIO_TEMPLATES[templateName],
    ...overrides,
    ability,
    svg,
    ...(meta?.behavior ? { behavior: meta.behavior } : {}),
    ...(meta?.identity ? { identity: meta.identity } : {})
  };
}
