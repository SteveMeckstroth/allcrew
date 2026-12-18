import {
  isSetupWindowOpen,
  MAX_ACTIVE_DEVICES,
  MAX_LINKED_ADULTS,
  openLeaderSeats,
  SANDBOX_CHILD_CAP,
  SANDBOX_LEADER_CAP,
  SANDBOX_ORGANIZATION_CAP,
  setupWindowEndsOn,
  WAIVED_COACH_SEAT_PRICE_USD,
  waivedCoachSeats,
} from './access.ts';
import { INVITE_CODE_PATTERN, type Deps } from './deps.ts';
import { isEntitlementActive, offering, PRO_ENTITLEMENT_ID, PRO_TRIAL_DAYS } from './entitlements.ts';
import { DomainError } from './errors.ts';
import { ACCESS_TOKEN_MINUTES, AUTH_CODE_MINUTES, isCompanionClient, MCP_PROTOCOL, MCP_RESOURCE } from './mcp.ts';
import { findMcpTool, mcpToolCatalog, type McpToolDefinition } from './mcp-tools.ts';
import { hashPassword, safeEqual } from './password.ts';
import { assertVerifier, pkceChallenge } from './pkce.ts';
import { flagOverlapsWithinGroups, intervalsOverlap, normalizeDriver } from './scheduling.ts';
import type { Store } from './store.ts';
import { addDays, addMinutes, assertBirthDate, assertRange, inclusiveDayRange, timestamp } from './time.ts';
import {
  toChildView,
  toInviteView,
  toOrganizationView,
  toPublicUser,
  type BookingRecord,
  type ChecklistCategory,
  type ChecklistProgress,
  type ChecklistView,
  type ChildRecord,
  type CompanionChecklist,
  type CompanionIdentity,
  type CompanionOpenSlot,
  type DeviceView,
  type EntitlementSource,
  type EventKind,
  type GroupSchedule,
  type InviteView,
  type McpDescription,
  type McpToolResult,
  type MemberOrganization,
  type MembershipRole,
  type OrganizationAccess,
  type OauthClientRecord,
  type OauthGrantRecord,
  type Offering,
  type OrganizationType,
  type OrganizationView,
  type PrivateSessionView,
  type PublicUser,
  type Role,
  type SlotRecord,
  type SubgroupKind,
  type SubgroupView,
  type TimelineEntry,
  type UserRecord,
} from './types.ts';

const EMAIL = /^[^\s@]+@[^\s@]+$/;

export class AllCrewService {
  constructor(
    private readonly store: Store,
    private readonly deps: Deps,
  ) {}

  offering(): Offering {
    return offering();
  }

  async signup(input: { name: string; email: string; password: string; role: Role }): Promise<PublicUser> {
    const name = requiredText(input.name, 'Name');
    const email = normalizeEmail(input.email);
    if (!EMAIL.test(email)) throw new DomainError('VALIDATION', 'Email is not valid');
    if (input.password.length < 8) throw new DomainError('VALIDATION', 'Password must be at least 8 characters');
    if (input.role !== 'coach' && input.role !== 'parent') {
      throw new DomainError('VALIDATION', 'Role must be coach or parent');
    }
    const existing = await this.store.findUserByEmail(email);
    if (existing) throw new DomainError('EMAIL_TAKEN', 'An account with that email already exists');
    const salt = this.deps.newId();
    const user: UserRecord = {
      id: this.deps.newId(),
      name,
      email,
      passwordHash: await hashPassword(input.password, salt),
      passwordSalt: salt,
      role: input.role,
      createdAt: this.deps.now(),
    };
    await this.store.insertUser(user);
    return toPublicUser(user);
  }

  async login(input: { email: string; password: string; deviceId?: string | null }): Promise<{ token: string; user: PublicUser }> {
    const email = normalizeEmail(input.email);
    const user = await this.store.findUserByEmail(email);
    const hash = user ? user.passwordHash : '';
    const actual = user ? await hashPassword(input.password, user.passwordSalt) : await hashPassword(input.password, 'missing');
    if (!user || !safeEqual(hash, actual)) {
      throw new DomainError('INVALID_CREDENTIALS', 'The credentials are not valid');
    }
    const deviceId = normalizeDeviceId(input.deviceId);
    if (deviceId) await this.claimDevice(user.id, deviceId);
    const now = this.deps.now();
    const token = this.deps.newToken();
    await this.store.insertAuthSession({
      token,
      userId: user.id,
      createdAt: now,
      deviceId,
      lastRefreshedAt: now,
      refreshSeq: deviceId ? await this.store.nextRefreshSeq(user.id) : 0,
      revokedAt: null,
    });
    return { token, user: toPublicUser(user) };
  }

  async listActiveDevices(token: string): Promise<DeviceView[]> {
    const user = await this.requireUser(token);
    const sessions = await this.store.listAuthSessionsForUser(user.id);
    const active = sessions.filter((session) => session.deviceId && !session.revokedAt);
    const byDevice = new Map<string, DeviceView>();
    for (const session of active) {
      if (!session.deviceId) continue;
      const current = byDevice.get(session.deviceId);
      if (!current || session.lastRefreshedAt > current.lastRefreshedAt) {
        byDevice.set(session.deviceId, { deviceId: session.deviceId, lastRefreshedAt: session.lastRefreshedAt });
      }
    }
    return [...byDevice.values()].sort((a, b) => a.deviceId.localeCompare(b.deviceId));
  }

  async createOrganization(token: string, input: { name: string; type: OrganizationType }): Promise<OrganizationView> {
    const user = await this.requireUser(token);
    const created = await this.store.listOrganizationsCreatedBy(user.id);
    if (created.length >= SANDBOX_ORGANIZATION_CAP) {
      throw new DomainError('SANDBOX_ORGANIZATION_LIMIT', 'The free coach sandbox allows 1 organization');
    }
    const name = requiredText(input.name, 'Organization name');
    const inviteCode = await this.allocateInviteCode();
    const org = {
      id: this.deps.newId(),
      name,
      type: input.type,
      inviteCode,
      createdBy: user.id,
      createdAt: this.deps.now(),
    };
    await this.store.insertOrganization(org);
    await this.ensureRole(user.id, org.id, 'leader');
    return toOrganizationView(org);
  }

  async addLeader(token: string, organizationId: string, coachUserId: string): Promise<void> {
    const actor = await this.requireUser(token);
    await this.requireLeader(actor, organizationId);
    const coach = await this.store.findUserById(coachUserId);
    if (!coach || coach.role !== 'coach') {
      throw new DomainError('NOT_A_COACH', 'Only a coach or leader account can lead an organization');
    }
    const existing = await this.store.findMembershipRole(organizationId, coach.id, 'leader');
    if (existing) return;
    await this.assertCanLead(coach, organizationId);
    await this.ensureRole(coach.id, organizationId, 'leader');
  }

  async joinOrganization(token: string, inviteCode: string): Promise<OrganizationView> {
    const redeemed = await this.redeemInvite(token, inviteCode);
    return redeemed.organization;
  }

  async addRosterChild(
    token: string,
    input: { organizationId: string; name: string; birthDate: string },
  ): Promise<ReturnType<typeof toChildView>> {
    const user = await this.requireUser(token);
    try {
      await this.requireLeader(user, input.organizationId);
    } catch (error) {
      if (error instanceof DomainError && error.code === 'FORBIDDEN') {
        throw new DomainError('ROSTER_LEADERS_ONLY', 'Only a coach or leader adds children to the roster');
      }
      throw error;
    }
    const name = requiredText(input.name, 'Child name');
    assertBirthDate(input.birthDate);
    await this.assertRosterCapacity(input.organizationId);
    const child: ChildRecord = {
      id: this.deps.newId(),
      parentUserId: null,
      createdBy: user.id,
      organizationId: input.organizationId,
      name,
      birthDate: input.birthDate,
      createdAt: this.deps.now(),
    };
    await this.store.insertChild(child);
    return toChildView(child);
  }

  async linkOwnAccount(token: string, organizationId: string, childId: string): Promise<void> {
    const user = await this.requireUser(token);
    await this.requireLeader(user, organizationId);
    const child = await this.requireChild(childId);
    if (child.organizationId !== organizationId) {
      throw new DomainError('VALIDATION', 'That child is not part of this organization');
    }
    await this.linkAdultToChild(user, child);
  }

  async generateFamilyInvite(token: string, organizationId: string, childId: string): Promise<InviteView> {
    const user = await this.requireUser(token);
    const child = await this.requireChild(childId);
    if (child.organizationId !== organizationId) {
      throw new DomainError('VALIDATION', 'That child is not part of this organization');
    }
    const leader = await this.store.findMembershipRole(organizationId, user.id, 'leader');
    const linked = await this.store.findChildLink(child.id, user.id);
    if (!leader && !linked) {
      throw new DomainError('FORBIDDEN', 'Only a leader or a linked adult can invite another adult');
    }
    return this.insertInvite({
      kind: 'family',
      organizationId,
      childId: child.id,
      createdBy: user.id,
    });
  }

  async generateLeaderInvite(token: string, organizationId: string): Promise<InviteView> {
    const user = await this.requireUser(token);
    await this.requireLeader(user, organizationId);
    return this.insertInvite({ kind: 'leader', organizationId, childId: null, createdBy: user.id });
  }

  async getInvite(token: string, code: string): Promise<InviteView> {
    const user = await this.requireUser(token);
    const invite = await this.requireInvite(code);
    await this.requireMember(user, invite.organizationId);
    return toInviteView(invite);
  }

  async redeemInvite(token: string, rawCode: string): Promise<{ organization: OrganizationView; invite: InviteView }> {
    const user = await this.requireUser(token);
    const invite = await this.requireInvite(rawCode);
    if (invite.redeemedBy) throw new DomainError('INVITE_REDEEMED', 'The invite code has already been redeemed');
    if (invite.kind === 'leader') {
      await this.assertCanLead(user, invite.organizationId);
      await this.store.markInviteRedeemed(invite.id, user.id, this.deps.now());
      await this.ensureRole(user.id, invite.organizationId, 'leader');
    } else {
      if (!invite.childId) throw new DomainError('INVITE_NOT_FOUND', 'The invite code is not valid');
      const child = await this.requireChild(invite.childId);
      await this.linkAdultToChild(user, child);
      await this.store.markInviteRedeemed(invite.id, user.id, this.deps.now());
    }
    const org = await this.store.findOrganizationById(invite.organizationId);
    if (!org) throw new DomainError('NOT_FOUND', 'Organization not found');
    const updated = await this.store.findInviteById(invite.id);
    if (!updated) throw new DomainError('NOT_FOUND', 'Invite not found');
    return { organization: toOrganizationView(org), invite: toInviteView(updated) };
  }

  async getChild(token: string, childId: string): Promise<ReturnType<typeof toChildView>> {
    const user = await this.requireUser(token);
    const child = await this.requireChild(childId);
    const link = await this.store.findChildLink(child.id, user.id);
    if (!link) await this.requireLeader(user, child.organizationId);
    return toChildView(await this.requireChild(childId));
  }

  async getMembership(token: string, organizationId: string): Promise<MembershipRole | null> {
    const user = await this.requireUser(token);
    const membership = await this.store.findMembership(organizationId, user.id);
    return membership?.role ?? null;
  }

  async hasMembershipRole(token: string, organizationId: string, role: MembershipRole): Promise<boolean> {
    const user = await this.requireUser(token);
    const membership = await this.store.findMembershipRole(organizationId, user.id, role);
    return membership !== null;
  }

  async isLinkedTo(token: string, childId: string): Promise<boolean> {
    const user = await this.requireUser(token);
    const link = await this.store.findChildLink(childId, user.id);
    return link !== null;
  }

  async linkedAdultCount(token: string, childId: string): Promise<number> {
    const user = await this.requireUser(token);
    const child = await this.requireChild(childId);
    const link = await this.store.findChildLink(child.id, user.id);
    if (!link) await this.requireLeader(user, child.organizationId);
    const links = await this.store.listChildLinksForChild(child.id);
    return links.length;
  }

  async listOrganizations(token: string): Promise<MemberOrganization[]> {
    const user = await this.requireUser(token);
    const memberships = await this.store.listMembershipsForUser(user.id);
    const byOrg = new Map<string, MembershipRole[]>();
    for (const membership of memberships) {
      const roles = byOrg.get(membership.organizationId) ?? [];
      roles.push(membership.role);
      byOrg.set(membership.organizationId, roles);
    }
    const views: MemberOrganization[] = [];
    for (const [organizationId, roles] of byOrg) {
      const org = await this.store.findOrganizationById(organizationId);
      if (!org) continue;
      views.push({
        ...toOrganizationView(org),
        roles,
        access: await this.organizationAccess(token, organizationId),
      });
    }
    views.sort((a, b) => a.name.localeCompare(b.name));
    return views;
  }

  async listRoster(token: string, organizationId: string): Promise<ReturnType<typeof toChildView>[]> {
    const user = await this.requireUser(token);
    await this.requireMember(user, organizationId);
    const children = await this.store.listChildrenForOrganization(organizationId);
    return children.map(toChildView).sort((a, b) => a.name.localeCompare(b.name));
  }

  async listMyChildren(token: string): Promise<ReturnType<typeof toChildView>[]> {
    const user = await this.requireUser(token);
    const children = await this.store.listChildrenForParent(user.id);
    return children.map(toChildView).sort((a, b) => a.name.localeCompare(b.name) || a.organizationId.localeCompare(b.organizationId));
  }

  async listEvents(token: string, organizationId: string) {
    const schedule = await this.getGroupSchedule(token, organizationId);
    return schedule.events;
  }

  async listSubgroups(token: string, organizationId: string): Promise<SubgroupView[]> {
    const user = await this.requireUser(token);
    await this.requireMember(user, organizationId);
    const subgroups = await this.store.listSubgroupsForOrganization(organizationId);
    const views: SubgroupView[] = [];
    for (const subgroup of subgroups) views.push(await this.getSubgroup(token, subgroup.id));
    views.sort((a, b) => a.name.localeCompare(b.name));
    return views;
  }

  async listChecklists(token: string, ownerType: 'event' | 'subgroup', ownerId: string): Promise<ChecklistView[]> {
    await this.checklistOwner(ownerType, ownerId);
    const user = await this.requireUser(token);
    const owner = await this.checklistOwner(ownerType, ownerId);
    await this.requireMember(user, owner.organizationId);
    const checklists = await this.store.listChecklistsForOwner(ownerType, ownerId);
    const views: ChecklistView[] = [];
    for (const checklist of checklists) views.push(await this.getChecklist(token, checklist.id));
    return views;
  }

  async listChecklistProgress(token: string, checklistId: string): Promise<ChecklistProgress[]> {
    const checklist = await this.getChecklist(token, checklistId);
    const owner = await this.checklistOwner(checklist.ownerType, checklist.ownerId);
    const children = await this.store.listChildrenForOrganization(owner.organizationId);
    const progress: ChecklistProgress[] = [];
    for (const child of children) progress.push(await this.getChecklistProgress(token, checklistId, child.id));
    return progress.sort((a, b) => a.childName.localeCompare(b.childName));
  }

  async organizationAccess(token: string, organizationId: string): Promise<OrganizationAccess> {
    const user = await this.requireUser(token);
    await this.requireMember(user, organizationId);
    return this.buildAccess(organizationId);
  }

  async organizationCreatedAt(token: string, organizationId: string): Promise<string> {
    const user = await this.requireUser(token);
    await this.requireMember(user, organizationId);
    const org = await this.store.findOrganizationById(organizationId);
    if (!org) throw new DomainError('NOT_FOUND', 'Organization not found');
    return org.createdAt;
  }

  async hasWaivedCoachSeat(token: string, organizationId?: string): Promise<boolean> {
    const user = await this.requireUser(token);
    return this.occupiesWaivedSeat(user, organizationId);
  }

  async ensureMembership(userId: string, organizationId: string, role: MembershipRole): Promise<void> {
    await this.ensureRole(userId, organizationId, role);
  }

  async grantEntitlement(input: {
    userId: string;
    source: EntitlementSource;
    endsAt: string;
    status?: 'active' | 'expired';
  }): Promise<void> {
    const user = await this.store.findUserById(input.userId);
    if (!user) throw new DomainError('NOT_FOUND', 'User not found');
    const now = this.deps.now();
    await this.store.upsertEntitlement({
      userId: user.id,
      entitlementId: PRO_ENTITLEMENT_ID,
      source: input.source,
      status: input.status ?? 'active',
      endsAt: input.endsAt,
      updatedAt: now,
    });
  }

  async scheduleEvent(
    token: string,
    input: { organizationId: string; name: string; kind: EventKind; date: string; start: string; end: string; location: string },
  ): Promise<{ id: string; name: string; kind: EventKind; startsAt: string; endsAt: string; location: string }> {
    const user = await this.requireUser(token);
    await this.requireLeader(user, input.organizationId);
    const startsAt = timestamp(input.date, input.start);
    const endsAt = timestamp(input.date, input.end);
    assertRange(startsAt, endsAt);
    const event = {
      id: this.deps.newId(),
      organizationId: input.organizationId,
      name: requiredText(input.name, 'Event name'),
      kind: input.kind,
      startsAt,
      endsAt,
      location: requiredText(input.location, 'Location'),
      createdAt: this.deps.now(),
    };
    await this.store.insertEvent(event);
    return {
      id: event.id,
      name: event.name,
      kind: event.kind,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      location: event.location,
    };
  }

  async createSubgroup(
    token: string,
    input: { organizationId: string; name: string; kind: SubgroupKind },
  ): Promise<SubgroupView> {
    const user = await this.requireUser(token);
    await this.requireLeader(user, input.organizationId);
    const subgroup = {
      id: this.deps.newId(),
      organizationId: input.organizationId,
      name: requiredText(input.name, 'Sub-group name'),
      kind: input.kind,
      createdAt: this.deps.now(),
    };
    await this.store.insertSubgroup(subgroup);
    return this.getSubgroup(token, subgroup.id);
  }

  async assignParticipant(token: string, subgroupId: string, childId: string, position: string): Promise<void> {
    const user = await this.requireUser(token);
    const subgroup = await this.requireSubgroup(subgroupId);
    await this.requireLeader(user, subgroup.organizationId);
    const child = await this.requireChild(childId);
    if (child.organizationId !== subgroup.organizationId) {
      throw new DomainError('VALIDATION', 'That child is not part of this organization');
    }
    await this.store.upsertAssignment({
      subgroupId,
      childId,
      position: requiredText(position, 'Position'),
    });
  }

  async schedulePractice(
    token: string,
    input: { subgroupId: string; date: string; start: string; end: string; location: string },
  ): Promise<{ id: string; subgroupId: string; startsAt: string; endsAt: string; location: string }> {
    const user = await this.requireUser(token);
    const subgroup = await this.requireSubgroup(input.subgroupId);
    await this.requireLeader(user, subgroup.organizationId);
    const startsAt = timestamp(input.date, input.start);
    const endsAt = timestamp(input.date, input.end);
    assertRange(startsAt, endsAt);
    const practice = {
      id: this.deps.newId(),
      subgroupId: subgroup.id,
      startsAt,
      endsAt,
      location: requiredText(input.location, 'Location'),
      createdAt: this.deps.now(),
    };
    await this.store.insertPractice(practice);
    return {
      id: practice.id,
      subgroupId: practice.subgroupId,
      startsAt: practice.startsAt,
      endsAt: practice.endsAt,
      location: practice.location,
    };
  }

  async getSubgroup(token: string, subgroupId: string): Promise<SubgroupView> {
    const user = await this.requireUser(token);
    const subgroup = await this.requireSubgroup(subgroupId);
    await this.requireMember(user, subgroup.organizationId);
    const assignments = await this.store.listAssignmentsForSubgroup(subgroup.id);
    const participants = [];
    for (const assignment of assignments) {
      const child = await this.requireChild(assignment.childId);
      participants.push({ childId: child.id, childName: child.name, position: assignment.position });
    }
    participants.sort((a, b) => a.childName.localeCompare(b.childName));
    return {
      id: subgroup.id,
      organizationId: subgroup.organizationId,
      name: subgroup.name,
      kind: subgroup.kind,
      participants,
    };
  }

  async getGroupSchedule(token: string, organizationId: string): Promise<GroupSchedule> {
    const user = await this.requireUser(token);
    await this.requireMember(user, organizationId);
    const events = await this.store.listEventsForOrganization(organizationId);
    const schedule: GroupSchedule = {
      organizationId,
      events: events
        .map((event) => ({
          id: event.id,
          name: event.name,
          kind: event.kind,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          location: event.location,
        }))
        .sort(byStartThenName),
      practices: [],
    };
    const subgroups = await this.store.listSubgroupsForOrganization(organizationId);
    for (const subgroup of subgroups) {
      const practices = await this.store.listPracticesForSubgroup(subgroup.id);
      for (const practice of practices) {
        schedule.practices.push({
          id: practice.id,
          subgroupId: subgroup.id,
          subgroupName: subgroup.name,
          startsAt: practice.startsAt,
          endsAt: practice.endsAt,
          location: practice.location,
        });
      }
    }
    schedule.practices.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.subgroupName.localeCompare(b.subgroupName));
    return schedule;
  }

  async addChecklist(
    token: string,
    input: {
      ownerType: 'event' | 'subgroup';
      ownerId: string;
      category: ChecklistCategory;
      title: string;
      items: string[];
    },
  ): Promise<ChecklistView> {
    const user = await this.requireUser(token);
    const owner = await this.checklistOwner(input.ownerType, input.ownerId);
    await this.requireLeader(user, owner.organizationId);
    if (input.items.length === 0) throw new DomainError('VALIDATION', 'A checklist needs at least one item');
    const checklist = {
      id: this.deps.newId(),
      ownerType: input.ownerType,
      ownerId: input.ownerId,
      category: input.category,
      title: requiredText(input.title, 'Checklist title'),
      createdAt: this.deps.now(),
    };
    await this.store.insertChecklist(checklist);
    for (let index = 0; index < input.items.length; index += 1) {
      const label = input.items[index];
      if (!label) continue;
      await this.store.insertChecklistItem({
        id: this.deps.newId(),
        checklistId: checklist.id,
        label: requiredText(label, 'Checklist item'),
        sortOrder: index,
      });
    }
    return this.getChecklist(token, checklist.id);
  }

  async setChecklistItem(token: string, itemId: string, childId: string, completed: boolean): Promise<void> {
    const user = await this.requireUser(token);
    const item = await this.store.findChecklistItem(itemId);
    if (!item) throw new DomainError('NOT_FOUND', 'Checklist item not found');
    const checklist = await this.requireChecklist(item.checklistId);
    const owner = await this.checklistOwner(checklist.ownerType, checklist.ownerId);
    await this.requireMember(user, owner.organizationId);
    const child = await this.requireChild(childId);
    const link = await this.store.findChildLink(child.id, user.id);
    if (!link) {
      throw new DomainError('FORBIDDEN', 'A linked adult completes checklist items for their own child');
    }
    if (child.organizationId !== owner.organizationId) {
      throw new DomainError('VALIDATION', 'That child is not part of this checklist');
    }
    await this.store.upsertChecklistCheck({
      itemId,
      childId,
      completed,
      updatedAt: this.deps.now(),
    });
  }

  async getChecklist(token: string, checklistId: string): Promise<ChecklistView> {
    const user = await this.requireUser(token);
    const checklist = await this.requireChecklist(checklistId);
    const owner = await this.checklistOwner(checklist.ownerType, checklist.ownerId);
    await this.requireMember(user, owner.organizationId);
    const items = await this.store.listChecklistItems(checklist.id);
    return {
      id: checklist.id,
      ownerType: checklist.ownerType,
      ownerId: checklist.ownerId,
      ownerName: owner.name,
      category: checklist.category,
      title: checklist.title,
      items: items
        .map((item) => ({ id: item.id, label: item.label, sortOrder: item.sortOrder }))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    };
  }

  async getChecklistProgress(token: string, checklistId: string, childId: string): Promise<ChecklistProgress> {
    const checklist = await this.getChecklist(token, checklistId);
    const child = await this.requireChild(childId);
    const user = await this.requireUser(token);
    await this.requireMember(user, child.organizationId);
    const items = [];
    let completed = 0;
    for (const item of checklist.items) {
      const check = await this.store.findChecklistCheck(item.id, childId);
      const done = check?.completed ?? false;
      if (done) completed += 1;
      items.push({ id: item.id, label: item.label, completed: done });
    }
    return {
      checklistId,
      childId,
      childName: child.name,
      completed,
      total: checklist.items.length,
      items,
    };
  }

  async postPrivateSession(
    token: string,
    input: { organizationId: string; date: string; start: string; end: string; roomName: string },
  ): Promise<PrivateSessionView> {
    const user = await this.requireUser(token);
    await this.requireLeader(user, input.organizationId);
    const startsAt = timestamp(input.date, input.start);
    const endsAt = timestamp(input.date, input.end);
    assertRange(startsAt, endsAt);
    const roomName = requiredText(input.roomName, 'Room');
    const room = await this.findOrCreateRoom(input.organizationId, roomName);
    const slots = await this.store.listSlots();
    if (slots.some((slot) => slot.coachUserId === user.id && intervalsOverlap(slot.startsAt, slot.endsAt, startsAt, endsAt))) {
      throw new DomainError('COACH_CONFLICT', 'The coach is already booked');
    }
    if (slots.some((slot) => slot.roomId === room.id && intervalsOverlap(slot.startsAt, slot.endsAt, startsAt, endsAt))) {
      throw new DomainError('ROOM_CONFLICT', 'The room is already booked');
    }
    const slot: SlotRecord = {
      id: this.deps.newId(),
      organizationId: input.organizationId,
      coachUserId: user.id,
      roomId: room.id,
      startsAt,
      endsAt,
      status: 'open',
      createdAt: this.deps.now(),
    };
    await this.store.insertSlot(slot);
    return this.toSessionView(slot, null);
  }

  async bookPrivateSession(token: string, slotId: string, childId: string, driverName: string): Promise<PrivateSessionView> {
    const user = await this.requireUser(token);
    if (!(await this.parentLimitsLifted(user))) {
      throw new DomainError('FREE_TIER_PRIVATE_SESSIONS', 'Private sessions require AllCrew Pro');
    }
    const slot = await this.store.findSlotById(slotId);
    if (!slot) throw new DomainError('NOT_FOUND', 'Private session not found');
    if (slot.status !== 'open') throw new DomainError('SLOT_NOT_OPEN', 'The slot is no longer open');
    await this.requireMember(user, slot.organizationId);
    const child = await this.requireChild(childId);
    const link = await this.store.findChildLink(child.id, user.id);
    if (!link) throw new DomainError('FORBIDDEN', 'A parent books for their own child');
    if (child.organizationId !== slot.organizationId) {
      throw new DomainError('VALIDATION', 'That child is not part of this organization');
    }
    if (await this.childHasPrivateConflict(child.id, slot.startsAt, slot.endsAt)) {
      throw new DomainError('CHILD_CONFLICT', 'The child is already booked');
    }
    const booking: BookingRecord = {
      id: this.deps.newId(),
      slotId: slot.id,
      childId: child.id,
      parentUserId: user.id,
      driverName: requiredText(driverName, 'Driver'),
      driverOverlap: false,
      createdAt: this.deps.now(),
    };
    await this.store.insertBooking(booking);
    await this.store.updateSlotStatus(slot.id, 'booked');
    await this.refreshDriverFlags();
    return this.getPrivateSession(token, slot.id);
  }

  async getPrivateSession(token: string, slotId: string): Promise<PrivateSessionView> {
    const user = await this.requireUser(token);
    const slot = await this.store.findSlotById(slotId);
    if (!slot) throw new DomainError('NOT_FOUND', 'Private session not found');
    await this.requireMember(user, slot.organizationId);
    const booking = await this.store.findBookingBySlotId(slot.id);
    return this.toSessionView(slot, booking);
  }

  async listPrivateSessions(token: string, organizationId: string): Promise<PrivateSessionView[]> {
    const user = await this.requireUser(token);
    await this.requireMember(user, organizationId);
    const slots = (await this.store.listSlots()).filter((slot) => slot.organizationId === organizationId);
    const views: PrivateSessionView[] = [];
    for (const slot of slots) {
      const booking = await this.store.findBookingBySlotId(slot.id);
      views.push(await this.toSessionView(slot, booking));
    }
    views.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.roomName.localeCompare(b.roomName));
    return views;
  }

  async getFamilyTimeline(token: string): Promise<TimelineEntry[]> {
    const user = await this.requireUser(token);
    const linked = await this.store.listChildrenForParent(user.id);
    if (!(await this.parentLimitsLifted(user))) {
      if (user.role === 'coach' && linked.length === 0) return [];
      throw new DomainError('FREE_TIER_FAMILY_TIMELINE', 'The family timeline requires AllCrew Pro');
    }
    const children = linked;
    const entries: TimelineEntry[] = [];

    for (const child of children) {
      const events = await this.store.listEventsForOrganization(child.organizationId);
      for (const event of events) {
        entries.push({
          id: `event:${event.id}:${child.id}`,
          childId: child.id,
          childName: child.name,
          title: event.name,
          kind: 'event',
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          location: event.location,
          driverName: null,
          childConflict: false,
          driverConflict: false,
        });
      }
      const assignments = await this.store.listAssignmentsForChild(child.id);
      for (const assignment of assignments) {
        const subgroup = await this.store.findSubgroupById(assignment.subgroupId);
        if (!subgroup) continue;
        const practices = await this.store.listPracticesForSubgroup(subgroup.id);
        for (const practice of practices) {
          entries.push({
            id: `practice:${practice.id}:${child.id}`,
            childId: child.id,
            childName: child.name,
            title: subgroup.name,
            kind: 'practice',
            startsAt: practice.startsAt,
            endsAt: practice.endsAt,
            location: practice.location,
            driverName: null,
            childConflict: false,
            driverConflict: false,
          });
        }
      }
    }

    const childIds = new Set(children.map((child) => child.id));
    const bookings = (await this.store.listBookings()).filter((booking) => childIds.has(booking.childId));
    for (const booking of bookings) {
      const slot = await this.store.findSlotById(booking.slotId);
      const child = children.find((candidate) => candidate.id === booking.childId);
      if (!slot || !child) continue;
      const coach = await this.store.findUserById(slot.coachUserId);
      const room = await this.store.findRoomById(slot.roomId);
      entries.push({
        id: `session:${booking.id}`,
        childId: child.id,
        childName: child.name,
        title: `Private session with ${coach?.name ?? 'coach'}`,
        kind: 'private_session',
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        location: room?.name ?? null,
        driverName: booking.driverName,
        childConflict: false,
        driverConflict: false,
      });
    }

    const childFlags = flagOverlapsWithinGroups(entries, (entry) => `child:${entry.childId}`);
    const driverFlags = flagOverlapsWithinGroups(entries, (entry) =>
      entry.driverName ? `driver:${normalizeDriver(entry.driverName)}` : null,
    );
    for (const entry of entries) {
      entry.childConflict = childFlags.has(entry.id);
      entry.driverConflict = driverFlags.has(entry.id);
    }
    entries.sort(
      (a, b) => a.startsAt.localeCompare(b.startsAt) || a.childName.localeCompare(b.childName) || a.title.localeCompare(b.title),
    );
    return entries;
  }

  mcpDescription(): McpDescription {
    return { resource: MCP_RESOURCE, protocol: MCP_PROTOCOL };
  }

  async connectCompanion(sessionToken: string, clientName: string): Promise<{ accessToken: string }> {
    if (!isCompanionClient(clientName)) {
      throw new DomainError('UNKNOWN_COMPANION', 'That AI companion is not supported');
    }
    const user = await this.requireUser(sessionToken);
    const issued = await this.issueCompanionGrant(user.id, clientName, null);
    return { accessToken: issued.accessToken };
  }

  async registerOauthClient(input: {
    clientName: string;
    redirectUris: string[];
    tokenEndpointAuthMethod?: string;
  }): Promise<OauthClientRecord> {
    const clientName = requiredText(input.clientName, 'Client name');
    if (input.redirectUris.length === 0) throw new DomainError('VALIDATION', 'A redirect URI is required');
    const redirectUris = input.redirectUris.map((uri) => assertHttpsRedirect(uri));
    const method = input.tokenEndpointAuthMethod ?? 'none';
    if (method !== 'none') {
      throw new DomainError('PUBLIC_CLIENT_REQUIRED', 'Marketplace clients use PKCE without a client secret');
    }
    const client: OauthClientRecord = {
      clientId: this.deps.newId(),
      clientName,
      redirectUris,
      tokenEndpointAuthMethod: 'none',
      createdAt: this.deps.now(),
    };
    await this.store.insertOauthClient(client);
    return client;
  }

  async beginOauthAuthorization(input: {
    sessionToken: string;
    clientId: string;
    redirectUri: string;
    codeChallenge: string | null;
    codeChallengeMethod: string | null;
    state: string | null;
  }): Promise<{ code: string; redirectUri: string; state: string | null }> {
    const user = await this.requireUser(input.sessionToken);
    const client = await this.requireOauthClient(input.clientId);
    const redirectUri = assertHttpsRedirect(input.redirectUri);
    if (!client.redirectUris.includes(redirectUri)) {
      throw new DomainError('REDIRECT_MISMATCH', 'The redirect URI is not registered');
    }
    if (!input.codeChallenge || input.codeChallengeMethod !== 'S256') {
      throw new DomainError('PKCE_REQUIRED', 'PKCE is required');
    }
    const now = this.deps.now();
    const code = this.deps.newToken();
    await this.store.insertAuthorizationCode({
      code,
      clientId: client.clientId,
      userId: user.id,
      redirectUri,
      codeChallenge: input.codeChallenge,
      expiresAt: addMinutes(now, AUTH_CODE_MINUTES),
      usedAt: null,
      createdAt: now,
    });
    return { code, redirectUri, state: input.state };
  }

  async exchangeOauthCode(input: {
    code: string;
    clientId: string;
    redirectUri: string;
    codeVerifier: string;
  }): Promise<{ accessToken: string; refreshToken: string; expiresIn: number; clientName: string }> {
    const authorization = await this.store.findAuthorizationCode(input.code);
    const redirectUri = assertHttpsRedirect(input.redirectUri);
    if (
      !authorization ||
      authorization.usedAt ||
      authorization.expiresAt <= this.deps.now() ||
      authorization.clientId !== input.clientId ||
      authorization.redirectUri !== redirectUri
    ) {
      throw new DomainError('AUTH_CODE_INVALID', 'The authorization code is no longer valid');
    }
    assertVerifier(input.codeVerifier);
    const challenge = await pkceChallenge(input.codeVerifier);
    if (!safeEqual(challenge, authorization.codeChallenge)) {
      throw new DomainError('PKCE_MISMATCH', 'The PKCE verifier does not match');
    }
    const client = await this.requireOauthClient(authorization.clientId);
    await this.store.markAuthorizationCodeUsed(authorization.code, this.deps.now());
    const issued = await this.issueCompanionGrant(authorization.userId, client.clientName, client.clientId);
    return { ...issued, clientName: client.clientName };
  }

  async refreshOauthToken(input: {
    refreshToken: string;
    clientId: string;
  }): Promise<{ accessToken: string; refreshToken: string; expiresIn: number; clientName: string }> {
    const current = await this.store.findOauthGrantByRefreshToken(input.refreshToken);
    if (!current || current.revokedAt || current.clientId !== input.clientId) {
      throw new DomainError('AUTH_CODE_INVALID', 'The refresh token is no longer valid');
    }
    await this.store.revokeOauthGrant(current.token, this.deps.now());
    const issued = await this.issueCompanionGrant(current.userId, current.clientName, current.clientId);
    return { ...issued, clientName: current.clientName };
  }

  async listCompanionTools(accessToken: string): Promise<McpToolDefinition[]> {
    await this.requireCompanion(accessToken);
    return mcpToolCatalog();
  }

  async callCompanionTool(accessToken: string, name: string, args: Record<string, unknown>): Promise<McpToolResult> {
    const tool = findMcpTool(name);
    if (!tool) throw new DomainError('NOT_FOUND', 'That MCP tool does not exist');
    if (name === 'family_timeline') {
      const entries = await this.readCompanionTimeline(accessToken, toolArg(args, 'from'), toolArg(args, 'to'));
      return { text: `The family timeline has ${entries.length} commitments.`, data: { entries } };
    }
    if (name === 'schedule_conflicts') {
      const conflicts = await this.readCompanionConflicts(accessToken, toolArg(args, 'from'), toolArg(args, 'to'));
      return { text: `There are ${conflicts.length} schedule conflicts.`, data: { conflicts } };
    }
    if (name === 'child_checklist') {
      const checklist = await this.readCompanionChecklist(accessToken, toolArg(args, 'checklistId'), toolArg(args, 'childId'));
      return { text: `The checklist has ${checklist.items.length} items.`, data: checklist };
    }
    if (name === 'open_private_sessions') {
      const slots = await this.listCompanionOpenSlots(accessToken);
      return { text: `There are ${slots.length} open private sessions.`, data: { slots } };
    }
    if (name === 'organization_schedule') {
      const schedule = await this.readCompanionSchedule(accessToken, toolArg(args, 'organizationId'));
      return { text: `The group schedule has ${schedule.events.length} events.`, data: schedule };
    }
    if (name === 'book_private_session') {
      const session = await this.bookCompanionSession(
        accessToken,
        toolArg(args, 'slotId'),
        toolArg(args, 'childId'),
        toolArg(args, 'driverName'),
      );
      return { text: `Booked the private session for ${session.booking?.childName ?? 'the child'}.`, data: session };
    }
    if (name === 'mark_checklist_item_packed') {
      await this.packCompanionItem(accessToken, toolArg(args, 'itemId'), toolArg(args, 'childId'));
      return { text: 'Marked the checklist item packed.', data: { packed: true } };
    }
    throw new DomainError('NOT_FOUND', 'That MCP tool does not exist');
  }

  async revokeCompanion(sessionToken: string, accessToken: string): Promise<void> {
    const user = await this.requireUser(sessionToken);
    const grant = await this.store.findOauthGrant(accessToken);
    if (!grant || grant.userId !== user.id) throw new DomainError('NOT_FOUND', 'AI companion connection not found');
    if (!grant.revokedAt) await this.store.revokeOauthGrant(accessToken, this.deps.now());
  }

  async companionIdentity(accessToken: string): Promise<CompanionIdentity> {
    const { user, grant } = await this.requireCompanion(accessToken);
    return {
      userId: user.id,
      name: user.name,
      clientName: grant.clientName,
      resource: MCP_RESOURCE,
      protocol: MCP_PROTOCOL,
    };
  }

  async listCompanionOpenSlots(accessToken: string | null): Promise<CompanionOpenSlot[]> {
    const { user } = await this.requireCompanion(accessToken);
    const memberships = await this.store.listMembershipsForUser(user.id);
    const slots: CompanionOpenSlot[] = [];
    for (const membership of memberships) {
      const sessions = await this.asUser(user, (token) => this.listPrivateSessions(token, membership.organizationId));
      for (const session of sessions) {
        if (session.status !== 'open') continue;
        slots.push({
          startsAt: session.startsAt,
          endsAt: session.endsAt,
          roomName: session.roomName,
          coachName: session.coachName,
        });
      }
    }
    slots.sort((left, right) => left.startsAt.localeCompare(right.startsAt) || left.roomName.localeCompare(right.roomName));
    return slots;
  }

  async readCompanionTimeline(accessToken: string, fromDate: string, toDate: string): Promise<TimelineEntry[]> {
    const { user } = await this.requireCompanion(accessToken);
    if (user.role !== 'parent') {
      throw new DomainError('MCP_FAMILY_ONLY', "The family timeline belongs to a parent's own children");
    }
    const range = inclusiveDayRange(fromDate, toDate);
    const entries = await this.asUser(user, (token) => this.getFamilyTimeline(token));
    return entries.filter((entry) => entry.startsAt <= range.end && range.start <= entry.endsAt);
  }

  async readCompanionConflicts(accessToken: string, fromDate: string, toDate: string): Promise<TimelineEntry[]> {
    const entries = await this.readCompanionTimeline(accessToken, fromDate, toDate);
    return entries.filter((entry) => entry.childConflict || entry.driverConflict);
  }

  async readCompanionSchedule(accessToken: string, organizationId: string): Promise<GroupSchedule> {
    const { user } = await this.requireCompanion(accessToken);
    const membership = await this.store.findMembership(organizationId, user.id);
    if (!membership) {
      throw new DomainError('ORG_NOT_LINKED', 'That organization is not linked to this account');
    }
    return this.asUser(user, (token) => this.getGroupSchedule(token, organizationId));
  }

  async readCompanionChecklist(accessToken: string, checklistId: string, childId: string): Promise<CompanionChecklist> {
    const { user } = await this.requireCompanion(accessToken);
    await this.assertChildVisible(user, childId);
    const checklist = await this.asUser(user, (token) => this.getChecklist(token, checklistId));
    const progress = await this.asUser(user, (token) => this.getChecklistProgress(token, checklistId, childId));
    return {
      category: checklist.category,
      items: progress.items.map((item) => ({ label: item.label, packed: item.completed })),
    };
  }

  async packCompanionItem(accessToken: string, itemId: string, childId: string): Promise<void> {
    const { user } = await this.requireCompanion(accessToken);
    await this.assertChildVisible(user, childId);
    await this.asUser(user, (token) => this.setChecklistItem(token, itemId, childId, true));
  }

  async bookCompanionSession(
    accessToken: string,
    slotId: string,
    childId: string,
    driverName: string,
  ): Promise<PrivateSessionView> {
    const { user } = await this.requireCompanion(accessToken);
    await this.assertChildVisible(user, childId);
    return this.asUser(user, (token) => this.bookPrivateSession(token, slotId, childId, driverName));
  }

  async hasProEntitlement(token: string): Promise<boolean> {
    const user = await this.requireUser(token);
    return this.parentHasPro(user);
  }

  async startTrial(token: string): Promise<void> {
    const user = await this.requireUser(token);
    if (user.role !== 'parent') {
      throw new DomainError('NOT_A_PARENT', 'Coaches and leaders already have full access');
    }
    const now = this.deps.now();
    await this.store.upsertEntitlement({
      userId: user.id,
      entitlementId: PRO_ENTITLEMENT_ID,
      source: 'trial',
      status: 'active',
      endsAt: addDays(now, PRO_TRIAL_DAYS),
      updatedAt: now,
    });
  }

  async applyRevenueCatEvent(input: {
    appUserId: string;
    type: string;
    entitlementIds: string[];
    endsAt: string | null;
  }): Promise<{ applied: boolean }> {
    if (input.type === 'TEST') return { applied: false };
    if (input.entitlementIds.length > 0 && !input.entitlementIds.includes(PRO_ENTITLEMENT_ID)) {
      return { applied: false };
    }
    const expired = input.type === 'EXPIRATION' || input.type === 'SUBSCRIPTION_PAUSED';
    const active =
      input.type === 'INITIAL_PURCHASE' ||
      input.type === 'RENEWAL' ||
      input.type === 'UNCANCELLATION' ||
      input.type === 'NON_RENEWING_PURCHASE' ||
      input.type === 'PRODUCT_CHANGE' ||
      input.type === 'SUBSCRIPTION_EXTENDED' ||
      input.type === 'TEMPORARY_ENTITLEMENT_GRANT' ||
      input.type === 'REFUND_REVERSED' ||
      input.type === 'CANCELLATION' ||
      input.type === 'BILLING_ISSUE';
    if (!expired && !active) return { applied: false };
    const user = await this.store.findUserById(input.appUserId);
    if (!user) return { applied: false };
    const now = this.deps.now();
    await this.store.upsertEntitlement({
      userId: user.id,
      entitlementId: PRO_ENTITLEMENT_ID,
      source: 'revenuecat',
      status: expired ? 'expired' : 'active',
      endsAt: input.endsAt ?? (expired ? now : '9999-12-31T23:59:59'),
      updatedAt: now,
    });
    return { applied: true };
  }

  async applyPurchasedEntitlement(input: { userId: string; entitlementId: string; endsAt: string }): Promise<void> {
    if (input.entitlementId !== PRO_ENTITLEMENT_ID) {
      throw new DomainError('UNKNOWN_ENTITLEMENT', 'Only the pro entitlement is recognized');
    }
    const user = await this.store.findUserById(input.userId);
    if (!user) throw new DomainError('NOT_FOUND', 'User not found');
    await this.store.upsertEntitlement({
      userId: user.id,
      entitlementId: PRO_ENTITLEMENT_ID,
      source: 'revenuecat',
      status: 'active',
      endsAt: input.endsAt,
      updatedAt: this.deps.now(),
    });
  }

  private async parentHasPro(user: UserRecord): Promise<boolean> {
    const record = await this.store.findEntitlement(user.id);
    return isEntitlementActive(record, this.deps.now());
  }

  private async assertParentOrgCapacity(user: UserRecord, organizationId: string): Promise<void> {
    const orgs = await this.parentOrganizationIds(user.id);
    if (!orgs.has(organizationId) && orgs.size >= 1 && !(await this.parentLimitsLifted(user))) {
      throw new DomainError(
        'FREE_TIER_ORGANIZATION_LIMIT',
        'The Free tier allows 1 organization. AllCrew Pro is required to join another.',
      );
    }
  }

  private async assertParentChildCapacity(user: UserRecord): Promise<void> {
    const children = await this.store.listChildrenForParent(user.id);
    if (children.length >= 1 && !(await this.parentLimitsLifted(user))) {
      throw new DomainError('FREE_TIER_CHILD_LIMIT', 'The Free tier allows 1 child. AllCrew Pro is required to link another.');
    }
  }

  private async parentLimitsLifted(user: UserRecord): Promise<boolean> {
    if (await this.hasPaidPro(user)) return true;
    if (await this.occupiesWaivedSeat(user)) return true;
    if (user.role === 'parent' && (await this.parentHasPro(user))) return true;
    return false;
  }

  private async hasPaidPro(user: UserRecord): Promise<boolean> {
    const record = await this.store.findEntitlement(user.id);
    return record?.source === 'revenuecat' && isEntitlementActive(record, this.deps.now());
  }

  private async parentOrganizationIds(userId: string): Promise<Set<string>> {
    const memberships = await this.store.listMembershipsForUser(userId);
    const ids = new Set(memberships.filter((membership) => membership.role === 'parent').map((membership) => membership.organizationId));
    const links = await this.store.listChildLinksForUser(userId);
    for (const link of links) {
      const child = await this.store.findChildById(link.childId);
      if (child) ids.add(child.organizationId);
    }
    return ids;
  }

  private async linkAdultToChild(user: UserRecord, child: ChildRecord): Promise<void> {
    const existing = await this.store.findChildLink(child.id, user.id);
    if (existing) {
      await this.ensureRole(user.id, child.organizationId, 'parent');
      return;
    }
    const links = await this.store.listChildLinksForChild(child.id);
    if (links.length >= MAX_LINKED_ADULTS) {
      throw new DomainError('CHILD_ADULT_LIMIT', 'A child can have 4 linked adults');
    }
    await this.assertParentOrgCapacity(user, child.organizationId);
    await this.assertParentChildCapacity(user);
    const now = this.deps.now();
    await this.store.insertChildLink({ childId: child.id, userId: user.id, createdAt: now });
    await this.store.markChildLinked(child.id, user.id);
    await this.ensureRole(user.id, child.organizationId, 'parent');
  }

  private async ensureRole(userId: string, organizationId: string, role: MembershipRole): Promise<void> {
    const existing = await this.store.findMembershipRole(organizationId, userId, role);
    if (existing) return;
    await this.store.insertMembership({ organizationId, userId, role, createdAt: this.deps.now() });
  }

  private async insertInvite(input: {
    kind: 'family' | 'leader';
    organizationId: string;
    childId: string | null;
    createdBy: string;
  }): Promise<InviteView> {
    const invite = {
      id: this.deps.newId(),
      code: await this.allocateInviteCode(),
      kind: input.kind,
      organizationId: input.organizationId,
      childId: input.childId,
      createdBy: input.createdBy,
      redeemedBy: null,
      redeemedAt: null,
      createdAt: this.deps.now(),
    };
    await this.store.insertInvite(invite);
    return toInviteView(invite);
  }

  private async requireInvite(rawCode: string) {
    const code = rawCode.trim().toUpperCase();
    const invite = await this.store.findInviteByCode(code);
    if (!invite) throw new DomainError('INVITE_NOT_FOUND', 'The invite code is not valid');
    return invite;
  }

  private async claimDevice(userId: string, deviceId: string): Promise<void> {
    const sessions = await this.store.listAuthSessionsForUser(userId);
    const active = sessions.filter((session) => session.deviceId && !session.revokedAt);
    const same = active.find((session) => session.deviceId === deviceId);
    const now = this.deps.now();
    if (same) {
      await this.store.revokeAuthSession(same.token, now);
      return;
    }
    if (active.length >= MAX_ACTIVE_DEVICES) {
      const oldest = [...active].sort(
        (a, b) => a.refreshSeq - b.refreshSeq || a.lastRefreshedAt.localeCompare(b.lastRefreshedAt),
      )[0];
      if (oldest) await this.store.revokeAuthSession(oldest.token, now);
    }
  }

  private async assertRosterCapacity(organizationId: string): Promise<void> {
    const org = await this.store.findOrganizationById(organizationId);
    if (!org) throw new DomainError('NOT_FOUND', 'Organization not found');
    if (isSetupWindowOpen(org.createdAt, this.deps.now())) return;
    if (await this.rosterIsUnlocked(organizationId)) return;
    const children = await this.store.listChildrenForOrganization(organizationId);
    if (children.length >= SANDBOX_CHILD_CAP) {
      throw new DomainError('SANDBOX_CHILD_LIMIT', 'The free coach sandbox allows 5 children');
    }
  }

  private async assertCanLead(user: UserRecord, organizationId: string): Promise<void> {
    const leaders = await this.organizationLeaders(organizationId);
    if (leaders.some((leader) => leader.userId === user.id)) return;
    if (await this.hasPaidPro(user)) return;
    const paying = await this.payingParentCount(organizationId);
    if (leaders.length < openLeaderSeats(paying)) return;
    if (await this.rosterIsUnlocked(organizationId)) {
      throw new DomainError('NO_OPEN_COACH_SEAT', 'The organization has no open coach seat');
    }
    throw new DomainError('SANDBOX_COACH_LIMIT', 'The free coach sandbox allows 2 coaches');
  }

  private async rosterIsUnlocked(organizationId: string): Promise<boolean> {
    if ((await this.payingParentCount(organizationId)) >= 3) return true;
    const leaders = await this.organizationLeaders(organizationId);
    for (const leader of leaders) {
      const user = await this.store.findUserById(leader.userId);
      if (user && (await this.hasPaidPro(user))) return true;
    }
    return false;
  }

  private async organizationLeaders(organizationId: string) {
    const memberships = await this.store.listMembershipsForOrganization(organizationId);
    return memberships
      .filter((membership) => membership.role === 'leader')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.userId.localeCompare(b.userId));
  }

  private async payingParentCount(organizationId: string): Promise<number> {
    const memberships = await this.store.listMembershipsForOrganization(organizationId);
    const leaderIds = new Set(memberships.filter((membership) => membership.role === 'leader').map((membership) => membership.userId));
    const parentIds = [
      ...new Set(
        memberships
          .filter((membership) => membership.role === 'parent' && !leaderIds.has(membership.userId))
          .map((membership) => membership.userId),
      ),
    ];
    let count = 0;
    for (const userId of parentIds) {
      const user = await this.store.findUserById(userId);
      if (user && (await this.hasPaidPro(user))) count += 1;
    }
    return count;
  }

  private async occupiesWaivedSeat(user: UserRecord, organizationId?: string): Promise<boolean> {
    const memberships = await this.store.listMembershipsForUser(user.id);
    const leaderOrgs = memberships.filter((membership) => membership.role === 'leader').map((membership) => membership.organizationId);
    const orgs = organizationId ? leaderOrgs.filter((id) => id === organizationId) : leaderOrgs;
    for (const orgId of orgs) {
      const leaders = await this.organizationLeaders(orgId);
      const index = leaders.findIndex((leader) => leader.userId === user.id);
      if (index < 0) continue;
      const seats = waivedCoachSeats(await this.payingParentCount(orgId));
      if (index < seats) return true;
    }
    return false;
  }

  private async buildAccess(organizationId: string): Promise<OrganizationAccess> {
    const org = await this.store.findOrganizationById(organizationId);
    if (!org) throw new DomainError('NOT_FOUND', 'Organization not found');
    const roster = await this.store.listChildrenForOrganization(organizationId);
    const leaders = await this.organizationLeaders(organizationId);
    const payingParentCount = await this.payingParentCount(organizationId);
    return {
      organizationId,
      rosterCount: roster.length,
      leaderCount: leaders.length,
      payingParentCount,
      waivedCoachSeats: waivedCoachSeats(payingParentCount),
      waivedSeatPriceUsd: WAIVED_COACH_SEAT_PRICE_USD,
      rosterUnlocked: await this.rosterIsUnlocked(organizationId),
      setupWindowOpen: isSetupWindowOpen(org.createdAt, this.deps.now()),
      setupWindowEndsOn: setupWindowEndsOn(org.createdAt),
      sandboxChildCap: SANDBOX_CHILD_CAP,
      sandboxLeaderCap: SANDBOX_LEADER_CAP,
    };
  }

  private async requireCompanion(accessToken: string | null): Promise<{ user: UserRecord; grant: OauthGrantRecord }> {
    if (!accessToken) throw new DomainError('MCP_AUTH_REQUIRED', 'AI companion sign-in is required');
    const grant = await this.store.findOauthGrant(accessToken);
    if (!grant) throw new DomainError('MCP_AUTH_REQUIRED', 'AI companion sign-in is required');
    if (grant.revokedAt) throw new DomainError('MCP_TOKEN_REVOKED', 'The AI companion token is revoked');
    if (grant.expiresAt <= this.deps.now()) throw new DomainError('MCP_TOKEN_EXPIRED', 'The AI companion token is expired');
    const user = await this.store.findUserById(grant.userId);
    if (!user) throw new DomainError('MCP_AUTH_REQUIRED', 'AI companion sign-in is required');
    if (user.role === 'parent' && !(await this.parentHasPro(user))) {
      throw new DomainError('MCP_PRO_REQUIRED', 'The AI companion requires AllCrew Pro');
    }
    return { user, grant };
  }

  private async assertChildVisible(user: UserRecord, childId: string): Promise<ChildRecord> {
    const child = await this.requireChild(childId);
    const link = await this.store.findChildLink(child.id, user.id);
    if (link) return child;
    const membership = await this.store.findMembershipRole(child.organizationId, user.id, 'leader');
    if (!membership) throw new DomainError('OTHER_FAMILY', 'That belongs to another family');
    return child;
  }

  private async issueCompanionGrant(
    userId: string,
    clientName: string,
    clientId: string | null,
  ): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    const now = this.deps.now();
    const grant: OauthGrantRecord = {
      token: this.deps.newToken(),
      refreshToken: this.deps.newToken(),
      userId,
      clientId,
      clientName,
      expiresAt: addMinutes(now, ACCESS_TOKEN_MINUTES),
      revokedAt: null,
      createdAt: now,
    };
    await this.store.insertOauthGrant(grant);
    return { accessToken: grant.token, refreshToken: grant.refreshToken, expiresIn: ACCESS_TOKEN_MINUTES * 60 };
  }

  private async requireOauthClient(clientId: string): Promise<OauthClientRecord> {
    const client = await this.store.findOauthClient(clientId);
    if (!client) throw new DomainError('OAUTH_CLIENT_NOT_FOUND', 'The OAuth client is not registered');
    return client;
  }

  private async asUser<T>(user: UserRecord, action: (token: string) => Promise<T>): Promise<T> {
    const now = this.deps.now();
    const token = this.deps.newToken();
    await this.store.insertAuthSession({
      token,
      userId: user.id,
      createdAt: now,
      deviceId: null,
      lastRefreshedAt: now,
      refreshSeq: 0,
      revokedAt: null,
    });
    return action(token);
  }

  private async requireUser(token: string): Promise<UserRecord> {
    const session = await this.store.findAuthSession(token);
    if (!session) throw new DomainError('AUTH_REQUIRED', 'Sign in is required');
    if (session.revokedAt) throw new DomainError('SESSION_REVOKED', 'The session was revoked');
    const user = await this.store.findUserById(session.userId);
    if (!user) throw new DomainError('AUTH_REQUIRED', 'Sign in is required');
    return user;
  }

  private async requireLeader(user: UserRecord, organizationId: string): Promise<void> {
    const membership = await this.store.findMembership(organizationId, user.id);
    if (!membership || membership.role !== 'leader') {
      throw new DomainError('FORBIDDEN', 'Only a coach or leader can do that');
    }
  }

  private async requireMember(user: UserRecord, organizationId: string): Promise<void> {
    const membership = await this.store.findMembership(organizationId, user.id);
    if (!membership) throw new DomainError('NOT_A_MEMBER', 'Join the organization first');
  }

  private async requireChild(childId: string): Promise<ChildRecord> {
    const child = await this.store.findChildById(childId);
    if (!child) throw new DomainError('NOT_FOUND', 'Child not found');
    return child;
  }

  private async requireSubgroup(subgroupId: string) {
    const subgroup = await this.store.findSubgroupById(subgroupId);
    if (!subgroup) throw new DomainError('NOT_FOUND', 'Sub-group not found');
    return subgroup;
  }

  private async requireChecklist(checklistId: string) {
    const checklist = await this.store.findChecklistById(checklistId);
    if (!checklist) throw new DomainError('NOT_FOUND', 'Checklist not found');
    return checklist;
  }

  private async checklistOwner(ownerType: 'event' | 'subgroup', ownerId: string): Promise<{ organizationId: string; name: string }> {
    if (ownerType === 'event') {
      const event = await this.store.findEventById(ownerId);
      if (!event) throw new DomainError('NOT_FOUND', 'Event not found');
      return { organizationId: event.organizationId, name: event.name };
    }
    const subgroup = await this.requireSubgroup(ownerId);
    return { organizationId: subgroup.organizationId, name: subgroup.name };
  }

  private async allocateInviteCode(): Promise<string> {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const code = this.deps.newInviteCode();
      if (!INVITE_CODE_PATTERN.test(code)) {
        throw new DomainError('INVITE_CODE_GENERATOR', 'Invite code generator returned an invalid code');
      }
      const existing = await this.store.findOrganizationByInviteCode(code);
      if (existing) continue;
      const invite = await this.store.findInviteByCode(code);
      if (!invite) return code;
    }
    throw new DomainError('INVITE_CODE_EXHAUSTED', 'Could not allocate an invite code');
  }

  private async findOrCreateRoom(organizationId: string, name: string): Promise<{ id: string; organizationId: string; name: string }> {
    const existing = await this.store.findRoomByName(organizationId, name);
    if (existing) return existing;
    const room = { id: this.deps.newId(), organizationId, name };
    await this.store.insertRoom(room);
    return room;
  }

  private async childHasPrivateConflict(childId: string, startsAt: string, endsAt: string): Promise<boolean> {
    const bookings = (await this.store.listBookings()).filter((booking) => booking.childId === childId);
    for (const booking of bookings) {
      const slot = await this.store.findSlotById(booking.slotId);
      if (slot && intervalsOverlap(slot.startsAt, slot.endsAt, startsAt, endsAt)) return true;
    }
    return false;
  }

  private async refreshDriverFlags(): Promise<void> {
    const slots = await this.store.listSlots();
    const slotById = new Map(slots.map((slot) => [slot.id, slot]));
    const bookings = await this.store.listBookings();
    const spans = bookings.flatMap((booking) => {
      const slot = slotById.get(booking.slotId);
      if (!slot) return [];
      return [
        {
          id: booking.id,
          driverName: booking.driverName,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
          current: booking.driverOverlap,
        },
      ];
    });
    const flagged = flagOverlapsWithinGroups(spans, (span) => `driver:${normalizeDriver(span.driverName)}`);
    for (const span of spans) {
      const next = flagged.has(span.id);
      if (next !== span.current) await this.store.updateBookingDriverOverlap(span.id, next);
    }
  }

  private async toSessionView(slot: SlotRecord, booking: BookingRecord | null): Promise<PrivateSessionView> {
    const coach = await this.store.findUserById(slot.coachUserId);
    const room = await this.store.findRoomById(slot.roomId);
    const child = booking ? await this.store.findChildById(booking.childId) : null;
    return {
      id: slot.id,
      organizationId: slot.organizationId,
      coachUserId: slot.coachUserId,
      coachName: coach?.name ?? 'Coach',
      roomId: slot.roomId,
      roomName: room?.name ?? 'Room',
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      status: slot.status,
      booking:
        booking && child
          ? {
              id: booking.id,
              childId: booking.childId,
              childName: child.name,
              parentUserId: booking.parentUserId,
              driverName: booking.driverName,
              driverOverlap: booking.driverOverlap,
            }
          : null,
    };
  }
}

function requiredText(value: string, label: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new DomainError('VALIDATION', `${label} is required`);
  return trimmed;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeDeviceId(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function byStartThenName<T extends { startsAt: string; name: string }>(left: T, right: T): number {
  return left.startsAt.localeCompare(right.startsAt) || left.name.localeCompare(right.name);
}

function toolArg(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== 'string' || value.trim() === '') throw new DomainError('VALIDATION', `${key} is required`);
  return value;
}

function assertHttpsRedirect(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new DomainError('VALIDATION', 'Redirect URI must be an https URL');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) {
    throw new DomainError('VALIDATION', 'Redirect URI must be an https URL');
  }
  return url.toString();
}

