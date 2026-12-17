import type {
  ChecklistCategory,
  ChecklistView,
  ChildView,
  EventKind,
  GroupSchedule,
  OrganizationType,
  OrganizationView,
  PublicUser,
  Role,
  SubgroupKind,
  SubgroupView,
} from '@/src/api/types';

export interface MemberOrganization extends OrganizationView {
  memberUserIds: string[];
}

export interface StoredSubgroup extends SubgroupView {
  kindKnown: boolean;
}

export interface StoredChecklist extends ChecklistView {
  organizationId: string;
  detailsKnown: boolean;
}

export interface Directory {
  organizations: MemberOrganization[];
  children: ChildView[];
  subgroups: StoredSubgroup[];
  checklists: StoredChecklist[];
}

export const emptyDirectory: Directory = {
  organizations: [],
  children: [],
  subgroups: [],
  checklists: [],
};

export function orgsFor(directory: Directory, userId: string): MemberOrganization[] {
  return directory.organizations.filter((org) => org.memberUserIds.includes(userId));
}

export function childrenFor(directory: Directory, user: PublicUser, orgs: MemberOrganization[]): ChildView[] {
  const ids = new Set(orgs.map((org) => org.id));
  return directory.children
    .filter((child) => ids.has(child.organizationId))
    .filter((child) => user.role === 'coach' || child.parentUserId === user.id)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function subgroupsFor(directory: Directory, orgs: MemberOrganization[]): StoredSubgroup[] {
  const ids = new Set(orgs.map((org) => org.id));
  return directory.subgroups
    .filter((subgroup) => ids.has(subgroup.organizationId))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function checklistsFor(directory: Directory, orgs: MemberOrganization[]): StoredChecklist[] {
  const ids = new Set(orgs.map((org) => org.id));
  return directory.checklists
    .filter((checklist) => ids.has(checklist.organizationId))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function upsertOrg(directory: Directory, org: OrganizationView, userId: string): Directory {
  const existing = directory.organizations.find((item) => item.id === org.id);
  const memberUserIds = existing ? unique([...existing.memberUserIds, userId]) : [userId];
  const next: MemberOrganization = { ...org, memberUserIds };
  return {
    ...directory,
    organizations: existing
      ? directory.organizations.map((item) => (item.id === org.id ? next : item))
      : [...directory.organizations, next],
  };
}

export function upsertChild(directory: Directory, child: ChildView): Directory {
  const exists = directory.children.some((item) => item.id === child.id);
  return {
    ...directory,
    children: exists ? directory.children.map((item) => (item.id === child.id ? child : item)) : [...directory.children, child],
  };
}

export function upsertSubgroup(directory: Directory, subgroup: SubgroupView, kindKnown: boolean): Directory {
  const existing = directory.subgroups.find((item) => item.id === subgroup.id);
  const next: StoredSubgroup = {
    ...subgroup,
    kindKnown: kindKnown || existing?.kindKnown === true,
    participants: subgroup.participants.length > 0 ? subgroup.participants : (existing?.participants ?? []),
  };
  return {
    ...directory,
    subgroups: existing
      ? directory.subgroups.map((item) => (item.id === subgroup.id ? next : item))
      : [...directory.subgroups, next],
  };
}

export function rememberPracticeGroups(
  directory: Directory,
  organizationId: string,
  practices: GroupSchedule['practices'],
): Directory {
  let next = directory;
  for (const practice of practices) {
    if (next.subgroups.some((item) => item.id === practice.subgroupId)) continue;
    next = upsertSubgroup(
      next,
      {
        id: practice.subgroupId,
        organizationId,
        name: practice.subgroupName,
        kind: 'sub_group',
        participants: [],
      },
      false,
    );
  }
  return next;
}

export function assignLocal(
  directory: Directory,
  subgroupId: string,
  childId: string,
  childName: string,
  position: string,
): Directory {
  return {
    ...directory,
    subgroups: directory.subgroups.map((subgroup) => {
      if (subgroup.id !== subgroupId) return subgroup;
      const participants = [
        ...subgroup.participants.filter((participant) => participant.childId !== childId),
        { childId, childName, position },
      ].sort((a, b) => a.childName.localeCompare(b.childName));
      return { ...subgroup, participants };
    }),
  };
}

export function upsertChecklist(directory: Directory, checklist: StoredChecklist): Directory {
  const existing = directory.checklists.find((item) => item.id === checklist.id);
  const next = existing?.detailsKnown && !checklist.detailsKnown ? existing : checklist;
  return {
    ...directory,
    checklists: existing
      ? directory.checklists.map((item) => (item.id === checklist.id ? next : item))
      : [...directory.checklists, next],
  };
}

export function isDirectory(value: unknown): value is Directory {
  if (!value || typeof value !== 'object') return false;
  const directory = value as Directory;
  return (
    Array.isArray(directory.organizations) &&
    Array.isArray(directory.children) &&
    Array.isArray(directory.subgroups) &&
    Array.isArray(directory.checklists)
  );
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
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
