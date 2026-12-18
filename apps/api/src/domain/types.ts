export const ORGANIZATION_TYPES = ['dance_cheer_studio', 'sports_team', 'scout_troop', 'club'] as const;
export const EVENT_KINDS = ['performance', 'competition', 'tournament', 'campout', 'council_event'] as const;
export const SUBGROUP_KINDS = ['routine', 'patrol', 'sub_group'] as const;
export const CHECKLIST_CATEGORIES = ['gear', 'costume', 'uniform', 'packing'] as const;

export type Role = 'coach' | 'parent';
export type MembershipRole = 'leader' | 'parent';
export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];
export type EventKind = (typeof EVENT_KINDS)[number];
export type SubgroupKind = (typeof SUBGROUP_KINDS)[number];
export type ChecklistCategory = (typeof CHECKLIST_CATEGORIES)[number];
export type SlotStatus = 'open' | 'booked';
export type ChecklistOwnerType = 'event' | 'subgroup';
export type EntitlementSource = 'trial' | 'revenuecat';
export type EntitlementStatus = 'active' | 'expired';
export type InviteKind = 'family' | 'leader';

function includes<T extends string>(values: readonly T[], value: string): value is T {
  return (values as readonly string[]).includes(value);
}

export function isOrganizationType(value: string): value is OrganizationType {
  return includes(ORGANIZATION_TYPES, value);
}

export function isEventKind(value: string): value is EventKind {
  return includes(EVENT_KINDS, value);
}

export function isSubgroupKind(value: string): value is SubgroupKind {
  return includes(SUBGROUP_KINDS, value);
}

export function isChecklistCategory(value: string): value is ChecklistCategory {
  return includes(CHECKLIST_CATEGORIES, value);
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  role: Role;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthSessionRecord {
  token: string;
  userId: string;
  createdAt: string;
  deviceId: string | null;
  lastRefreshedAt: string;
  refreshSeq: number;
  revokedAt: string | null;
}

export interface OauthGrantRecord {
  token: string;
  userId: string;
  clientId: string | null;
  clientName: string;
  refreshToken: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface OauthClientRecord {
  clientId: string;
  clientName: string;
  redirectUris: string[];
  tokenEndpointAuthMethod: 'none';
  createdAt: string;
}

export interface OauthAuthorizationCodeRecord {
  code: string;
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface OrganizationRecord {
  id: string;
  name: string;
  type: OrganizationType;
  inviteCode: string;
  createdBy: string;
  createdAt: string;
}

export interface OrganizationView {
  id: string;
  name: string;
  type: OrganizationType;
  inviteCode: string;
}

export interface MembershipRecord {
  organizationId: string;
  userId: string;
  role: MembershipRole;
  createdAt: string;
}

export interface ChildRecord {
  id: string;
  /** First linked adult, or null while the child is roster-only. */
  parentUserId: string | null;
  createdBy: string;
  organizationId: string;
  name: string;
  birthDate: string;
  createdAt: string;
}

export interface ChildView {
  id: string;
  parentUserId: string | null;
  organizationId: string;
  name: string;
  birthDate: string;
}

export interface ChildLinkRecord {
  childId: string;
  userId: string;
  createdAt: string;
}

export interface InviteRecord {
  id: string;
  code: string;
  kind: InviteKind;
  organizationId: string;
  childId: string | null;
  createdBy: string;
  redeemedBy: string | null;
  redeemedAt: string | null;
  createdAt: string;
}

export interface InviteView {
  id: string;
  code: string;
  kind: InviteKind;
  organizationId: string;
  childId: string | null;
  createdBy: string;
  redeemedBy: string | null;
  redeemedAt: string | null;
}

export interface DeviceView {
  deviceId: string;
  lastRefreshedAt: string;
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

export interface EventRecord {
  id: string;
  organizationId: string;
  name: string;
  kind: EventKind;
  startsAt: string;
  endsAt: string;
  location: string;
  createdAt: string;
}

export interface SubgroupRecord {
  id: string;
  organizationId: string;
  name: string;
  kind: SubgroupKind;
  createdAt: string;
}

export interface AssignmentRecord {
  subgroupId: string;
  childId: string;
  position: string;
}

export interface PracticeRecord {
  id: string;
  subgroupId: string;
  startsAt: string;
  endsAt: string;
  location: string;
  createdAt: string;
}

export interface ChecklistRecord {
  id: string;
  ownerType: ChecklistOwnerType;
  ownerId: string;
  category: ChecklistCategory;
  title: string;
  createdAt: string;
}

export interface ChecklistItemRecord {
  id: string;
  checklistId: string;
  label: string;
  sortOrder: number;
}

export interface ChecklistCheckRecord {
  itemId: string;
  childId: string;
  completed: boolean;
  updatedAt: string;
}

export interface RoomRecord {
  id: string;
  organizationId: string;
  name: string;
}

export interface SlotRecord {
  id: string;
  organizationId: string;
  coachUserId: string;
  roomId: string;
  startsAt: string;
  endsAt: string;
  status: SlotStatus;
  createdAt: string;
}

export interface BookingRecord {
  id: string;
  slotId: string;
  childId: string;
  parentUserId: string;
  driverName: string;
  driverOverlap: boolean;
  createdAt: string;
}

export interface EntitlementRecord {
  userId: string;
  entitlementId: string;
  source: EntitlementSource;
  status: EntitlementStatus;
  endsAt: string;
  updatedAt: string;
}

export interface SubgroupView {
  id: string;
  organizationId: string;
  name: string;
  kind: SubgroupKind;
  participants: { childId: string; childName: string; position: string }[];
}

export interface GroupSchedule {
  organizationId: string;
  events: {
    id: string;
    name: string;
    kind: EventKind;
    startsAt: string;
    endsAt: string;
    location: string;
  }[];
  practices: {
    id: string;
    subgroupId: string;
    subgroupName: string;
    startsAt: string;
    endsAt: string;
    location: string;
  }[];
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

export interface McpDescription {
  resource: string;
  protocol: string;
}

export interface CompanionIdentity {
  userId: string;
  name: string;
  clientName: string;
  resource: string;
  protocol: string;
}

export interface CompanionOpenSlot {
  startsAt: string;
  endsAt: string;
  roomName: string;
  coachName: string;
}

export interface McpToolResult {
  text: string;
  data: unknown;
}

export interface CompanionChecklist {
  category: ChecklistCategory;
  items: { label: string; packed: boolean }[];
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

export function toPublicUser(user: UserRecord): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export function toOrganizationView(org: OrganizationRecord): OrganizationView {
  return { id: org.id, name: org.name, type: org.type, inviteCode: org.inviteCode };
}

export function toChildView(child: ChildRecord): ChildView {
  return {
    id: child.id,
    parentUserId: child.parentUserId,
    organizationId: child.organizationId,
    name: child.name,
    birthDate: child.birthDate,
  };
}

export function toInviteView(invite: InviteRecord): InviteView {
  return {
    id: invite.id,
    code: invite.code,
    kind: invite.kind,
    organizationId: invite.organizationId,
    childId: invite.childId,
    createdBy: invite.createdBy,
    redeemedBy: invite.redeemedBy,
    redeemedAt: invite.redeemedAt,
  };
}
