import type { ChecklistCategory, EventKind, OrganizationType, SubgroupKind } from '../../src/domain/types.ts';

export const ORGANIZATION_LABELS: Record<string, OrganizationType> = {
  'Dance/Cheer Studio': 'dance_cheer_studio',
  'Sports Team': 'sports_team',
  'Scout Troop': 'scout_troop',
  Club: 'club',
};

export const EVENT_LABELS: Record<string, EventKind> = {
  Performance: 'performance',
  Competition: 'competition',
  Tournament: 'tournament',
  Campout: 'campout',
  'Council Event': 'council_event',
};

export const SUBGROUP_LABELS: Record<string, SubgroupKind> = {
  Routine: 'routine',
  Patrol: 'patrol',
  'Sub-Group': 'sub_group',
};

export const CHECKLIST_LABELS: Record<string, ChecklistCategory> = {
  Gear: 'gear',
  Costume: 'costume',
  Uniform: 'uniform',
  Packing: 'packing',
};

export function fromLabel<V extends string>(map: Record<string, V>, label: string, noun: string): V {
  const value = map[label];
  if (!value) {
    throw new Error(`Unknown ${noun} "${label}". Expected one of: ${Object.keys(map).join(', ')}`);
  }
  return value;
}
