import type {
  ChecklistCategory,
  ChecklistView,
  ChildView,
  EventKind,
  MemberOrganization,
  OrganizationAccess,
  OrganizationType,
  Role,
  SubgroupKind,
  SubgroupView,
} from '@/src/api/types';

export interface StoredChecklist extends ChecklistView {
  organizationId: string;
}

export interface Directory {
  organizations: MemberOrganization[];
  roster: ChildView[];
  children: ChildView[];
  subgroups: SubgroupView[];
  checklists: StoredChecklist[];
}

export const emptyDirectory: Directory = {
  organizations: [],
  roster: [],
  children: [],
  subgroups: [],
  checklists: [],
};

export function leadsOrganization(org: MemberOrganization): boolean {
  return org.roles.includes('leader');
}

export function parentInOrganization(org: MemberOrganization): boolean {
  return org.roles.includes('parent');
}

export function accessLabel(access: OrganizationAccess): string {
  if (access.rosterUnlocked && access.waivedCoachSeats > 0) {
    const seats = access.waivedCoachSeats === 1 ? '1 coach seat waived at $0' : `${access.waivedCoachSeats} coach seats waived at $0`;
    return `Roster unlocked · ${seats} · ${access.payingParentCount} paying parents`;
  }
  if (access.rosterUnlocked) {
    return `Roster unlocked · ${access.payingParentCount} paying parents`;
  }
  if (access.setupWindowOpen) {
    return `Setup window open through ${access.setupWindowEndsOn} · ${access.rosterCount} children · ${access.leaderCount} of ${access.sandboxLeaderCap} leaders`;
  }
  return `Free sandbox · ${access.rosterCount} of ${access.sandboxChildCap} children · ${access.leaderCount} of ${access.sandboxLeaderCap} leaders`;
}

export function isDirectory(value: unknown): value is Directory {
  if (!value || typeof value !== 'object') return false;
  const directory = value as Directory;
  return (
    Array.isArray(directory.organizations) &&
    Array.isArray(directory.roster) &&
    Array.isArray(directory.children) &&
    Array.isArray(directory.subgroups) &&
    Array.isArray(directory.checklists) &&
    directory.organizations.every((org) => Array.isArray(org.roles) && !!org.access)
  );
}

export const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'coach', label: 'Coach/Leader' },
  { value: 'parent', label: 'Parent' },
];

export const ORGANIZATION_OPTIONS: { value: OrganizationType; label: string }[] = [
  { value: 'dance_cheer_studio', label: 'Dance/Cheer Studio' },
  { value: 'sports_team', label: 'Sports Team' },
  { value: 'scout_troop', label: 'Scout Troop' },
  { value: 'club', label: 'Club' },
];

export const EVENT_OPTIONS: { value: EventKind; label: string }[] = [
  { value: 'performance', label: 'Performance' },
  { value: 'competition', label: 'Competition' },
  { value: 'tournament', label: 'Tournament' },
  { value: 'campout', label: 'Campout' },
  { value: 'council_event', label: 'Council Event' },
];

export const SUBGROUP_OPTIONS: { value: SubgroupKind; label: string }[] = [
  { value: 'routine', label: 'Routine' },
  { value: 'patrol', label: 'Patrol' },
  { value: 'sub_group', label: 'Sub-Group' },
];

export const CHECKLIST_OPTIONS: { value: ChecklistCategory; label: string }[] = [
  { value: 'gear', label: 'Gear' },
  { value: 'costume', label: 'Costume' },
  { value: 'uniform', label: 'Uniform' },
  { value: 'packing', label: 'Packing' },
];

export function labelFor<T extends string>(options: readonly { value: T; label: string }[], value: T): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

export function roleLabel(role: Role): string {
  return role === 'coach' ? 'Coach/Leader' : 'Parent';
}

export function membershipLabel(org: MemberOrganization): string {
  const leader = leadsOrganization(org);
  const parent = parentInOrganization(org);
  if (leader && parent) return 'Leader and parent';
  if (leader) return 'Leader';
  return 'Parent';
}
