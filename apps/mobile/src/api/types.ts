export type Role = 'coach' | 'parent';
export type MembershipRole = 'leader' | 'parent';
export type OrganizationType = 'dance_cheer_studio' | 'sports_team' | 'scout_troop' | 'club';
export type EventKind = 'performance' | 'competition' | 'tournament' | 'campout' | 'council_event';
export type SubgroupKind = 'routine' | 'patrol' | 'sub_group';
export type ChecklistCategory = 'gear' | 'costume' | 'uniform' | 'packing';
export type SlotStatus = 'open' | 'booked';
export type ChecklistOwnerType = 'event' | 'subgroup';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface OrganizationView {
  id: string;
  name: string;
  type: OrganizationType;
  inviteCode: string;
}

export interface OrganizationAccess {
  organizationId: string;
  rosterCount: number;
  leaderCount: number;
  payingParentCount: number;
  waivedCoachSeats: number;
  waivedSeatPriceUsd: number;
  rosterUnlocked: boolean;
  setupWindowOpen: boolean;
  setupWindowEndsOn: string;
  sandboxChildCap: number;
  sandboxLeaderCap: number;
}

export interface MemberOrganization extends OrganizationView {
  roles: MembershipRole[];
  access: OrganizationAccess;
}

export interface ChildView {
  id: string;
  parentUserId: string | null;
  organizationId: string;
  name: string;
  birthDate: string;
}

export interface InviteView {
  id: string;
  code: string;
  kind: 'family' | 'leader';
  organizationId: string;
  childId: string | null;
  createdBy: string;
  redeemedBy: string | null;
  redeemedAt: string | null;
}

export interface ScheduleEvent {
  id: string;
  name: string;
  kind: EventKind;
  startsAt: string;
  endsAt: string;
  location: string;
}

export interface SchedulePractice {
  id: string;
  subgroupId: string;
  subgroupName: string;
  startsAt: string;
  endsAt: string;
  location: string;
}

export interface GroupSchedule {
  organizationId: string;
  events: ScheduleEvent[];
  practices: SchedulePractice[];
}

export interface SubgroupView {
  id: string;
  organizationId: string;
  name: string;
  kind: SubgroupKind;
  participants: { childId: string; childName: string; position: string }[];
}

export interface ChecklistView {
  id: string;
  ownerType: ChecklistOwnerType;
  ownerId: string;
  ownerName: string;
  category: ChecklistCategory;
  title: string;
  items: { id: string; label: string; sortOrder: number }[];
}

export interface ChecklistProgress {
  checklistId: string;
  childId: string;
  childName: string;
  completed: number;
  total: number;
  items: { id: string; label: string; completed: boolean }[];
}

export interface PrivateSessionView {
  id: string;
  organizationId: string;
  coachUserId: string;
  coachName: string;
  roomId: string;
  roomName: string;
  startsAt: string;
  endsAt: string;
  status: SlotStatus;
  booking: {
    id: string;
    childId: string;
    childName: string;
    parentUserId: string;
    driverName: string;
    driverOverlap: boolean;
  } | null;
}

export interface TimelineEntry {
  id: string;
  childId: string;
  childName: string;
  title: string;
  kind: 'event' | 'practice' | 'private_session';
  startsAt: string;
  endsAt: string;
  location: string | null;
  driverName: string | null;
  childConflict: boolean;
  driverConflict: boolean;
}

export interface Offering {
  entitlementId: 'pro';
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  trialDays: number;
}

export interface Entitlement {
  entitlementId: 'pro';
  active: boolean;
}

export interface HealthBody {
  ok?: boolean;
  service?: string;
  db?: string;
}
