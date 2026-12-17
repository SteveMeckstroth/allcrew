import { INVITE_CODE_PATTERN, type Deps } from './deps.ts';
import { isEntitlementActive, offering, PRO_ENTITLEMENT_ID, PRO_TRIAL_DAYS } from './entitlements.ts';
import { DomainError } from './errors.ts';
import { isCompanionClient, MCP_PROTOCOL, MCP_RESOURCE } from './mcp.ts';
import { hashPassword, safeEqual } from './password.ts';
import { flagOverlapsWithinGroups, intervalsOverlap, normalizeDriver } from './scheduling.ts';
import type { Store } from './store.ts';
import { addDays, assertBirthDate, assertRange, inclusiveDayRange, timestamp } from './time.ts';
import {
  toChildView,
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
  type EventKind,
  type GroupSchedule,
  type McpDescription,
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

  async login(input: { email: string; password: string }): Promise<{ token: string; user: PublicUser }> {
    const email = normalizeEmail(input.email);
    const user = await this.store.findUserByEmail(email);
    const hash = user ? user.passwordHash : '';
    const actual = user ? await hashPassword(input.password, user.passwordSalt) : await hashPassword(input.password, 'missing');
    if (!user || !safeEqual(hash, actual)) {
      throw new DomainError('INVALID_CREDENTIALS', 'The credentials are not valid');
    }
    const token = this.deps.newToken();
    await this.store.insertAuthSession({ token, userId: user.id, createdAt: this.deps.now() });
    return { token, user: toPublicUser(user) };
  }

  async createOrganization(token: string, input: { name: string; type: OrganizationType }): Promise<OrganizationView> {
    const user = await this.requireUser(token);
    if (user.role !== 'coach') throw new DomainError('FORBIDDEN', 'Only a coach or leader can create an organization');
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
    await this.store.insertMembership({
      organizationId: org.id,
      userId: user.id,
      role: 'leader',
      createdAt: this.deps.now(),
    });
    return toOrganizationView(org);
  }

  async addLeader(token: string, organizationId: string, coachUserId: string): Promise<void> {
    const actor = await this.requireUser(token);
    await this.requireLeader(actor, organizationId);
    const coach = await this.store.findUserById(coachUserId);
    if (!coach || coach.role !== 'coach') {
      throw new DomainError('NOT_A_COACH', 'Only a coach or leader account can lead an organization');
    }
    const existing = await this.store.findMembership(organizationId, coach.id);
    if (existing) return;
    await this.store.insertMembership({
      organizationId,
      userId: coach.id,
      role: 'leader',
      createdAt: this.deps.now(),
    });
  }

  async joinOrganization(token: string, inviteCode: string): Promise<OrganizationView> {
    const user = await this.requireUser(token);
    if (user.role !== 'parent') throw new DomainError('NOT_A_PARENT', 'Only a parent joins with an invite code');
    const org = await this.store.findOrganizationByInviteCode(inviteCode.trim().toUpperCase());
    if (!org) throw new DomainError('INVITE_NOT_FOUND', 'The invite code is not valid');
    const existing = await this.store.findMembership(org.id, user.id);
    if (existing) return toOrganizationView(org);
    await this.assertParentOrgCapacity(user);
    await this.store.insertMembership({
      organizationId: org.id,
      userId: user.id,
      role: 'parent',
      createdAt: this.deps.now(),
    });
    return toOrganizationView(org);
  }

  async linkChild(
    token: string,
    input: { organizationId: string; name: string; birthDate: string },
  ): Promise<ReturnType<typeof toChildView>> {
    const user = await this.requireUser(token);
    if (user.role !== 'parent') throw new DomainError('NOT_A_PARENT', 'Only a parent can link a child');
    await this.requireMember(user, input.organizationId);
    const name = requiredText(input.name, 'Child name');
    assertBirthDate(input.birthDate);
    await this.assertParentChildCapacity(user);
    const child: ChildRecord = {
      id: this.deps.newId(),
      parentUserId: user.id,
      organizationId: input.organizationId,
      name,
      birthDate: input.birthDate,
      createdAt: this.deps.now(),
    };
    await this.store.insertChild(child);
    return toChildView(child);
  }

  async getChild(token: string, childId: string): Promise<ReturnType<typeof toChildView>> {
    const user = await this.requireUser(token);
    const child = await this.requireChild(childId);
    if (child.parentUserId !== user.id) {
      await this.requireLeader(user, child.organizationId);
    }
    return toChildView(child);
  }

  async getMembership(token: string, organizationId: string): Promise<'leader' | 'parent' | null> {
    const user = await this.requireUser(token);
    const membership = await this.store.findMembership(organizationId, user.id);
    return membership?.role ?? null;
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
    if (user.role !== 'parent') throw new DomainError('FORBIDDEN', 'A parent updates checklist items');
    const item = await this.store.findChecklistItem(itemId);
    if (!item) throw new DomainError('NOT_FOUND', 'Checklist item not found');
    const checklist = await this.requireChecklist(item.checklistId);
    const owner = await this.checklistOwner(checklist.ownerType, checklist.ownerId);
    await this.requireMember(user, owner.organizationId);
    const child = await this.requireChild(childId);
    if (child.parentUserId !== user.id) {
      throw new DomainError('FORBIDDEN', 'A parent completes checklist items for their own child');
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
    if (child.parentUserId !== user.id) await this.requireLeader(user, child.organizationId);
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
    if (user.role !== 'parent') throw new DomainError('NOT_A_PARENT', 'Only a parent can book a private session');
    if (!(await this.parentHasPro(user))) {
      throw new DomainError('FREE_TIER_PRIVATE_SESSIONS', 'Private sessions require AllCrew Pro');
    }
    const slot = await this.store.findSlotById(slotId);
    if (!slot) throw new DomainError('NOT_FOUND', 'Private session not found');
    if (slot.status !== 'open') throw new DomainError('SLOT_NOT_OPEN', 'The slot is no longer open');
    await this.requireMember(user, slot.organizationId);
    const child = await this.requireChild(childId);
    if (child.parentUserId !== user.id) throw new DomainError('FORBIDDEN', 'A parent books for their own child');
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
    if (user.role === 'coach') return [];
    if (!(await this.parentHasPro(user))) {
      throw new DomainError('FREE_TIER_FAMILY_TIMELINE', 'The family timeline requires AllCrew Pro');
    }
    const memberships = await this.store.listMembershipsForUser(user.id);
    const orgIds = new Set(memberships.filter((membership) => membership.role === 'parent').map((membership) => membership.organizationId));
    const children = (await this.store.listChildrenForParent(user.id)).filter((child) => orgIds.has(child.organizationId));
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

    const bookings = (await this.store.listBookings()).filter((booking) => booking.parentUserId === user.id);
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
    const accessToken = this.deps.newToken();
    const grant: OauthGrantRecord = {
      token: accessToken,
      userId: user.id,
      clientName,
      revokedAt: null,
      createdAt: this.deps.now(),
    };
    await this.store.insertOauthGrant(grant);
    return { accessToken };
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
    if (user.role !== 'parent') return false;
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

  async applyPurchasedEntitlement(input: { userId: string; entitlementId: string; endsAt: string }): Promise<void> {
    if (input.entitlementId !== PRO_ENTITLEMENT_ID) {
      throw new DomainError('UNKNOWN_ENTITLEMENT', 'Only the pro entitlement is recognized');
    }
    const user = await this.store.findUserById(input.userId);
    if (!user) throw new DomainError('NOT_FOUND', 'User not found');
    if (user.role !== 'parent') return;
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

  private async assertParentOrgCapacity(user: UserRecord): Promise<void> {
    const memberships = await this.store.listMembershipsForUser(user.id);
    const parentMemberships = memberships.filter((membership) => membership.role === 'parent');
    if (parentMemberships.length >= 1 && !(await this.parentHasPro(user))) {
      throw new DomainError(
        'FREE_TIER_ORGANIZATION_LIMIT',
        'The Free tier allows 1 organization. AllCrew Pro is required to join another.',
      );
    }
  }

  private async assertParentChildCapacity(user: UserRecord): Promise<void> {
    const children = await this.store.listChildrenForParent(user.id);
    if (children.length >= 1 && !(await this.parentHasPro(user))) {
      throw new DomainError('FREE_TIER_CHILD_LIMIT', 'The Free tier allows 1 child. AllCrew Pro is required to link another.');
    }
  }

  private async requireCompanion(accessToken: string | null): Promise<{ user: UserRecord; grant: OauthGrantRecord }> {
    if (!accessToken) throw new DomainError('MCP_AUTH_REQUIRED', 'AI companion sign-in is required');
    const grant = await this.store.findOauthGrant(accessToken);
    if (!grant) throw new DomainError('MCP_AUTH_REQUIRED', 'AI companion sign-in is required');
    if (grant.revokedAt) throw new DomainError('MCP_TOKEN_REVOKED', 'The AI companion token is revoked');
    const user = await this.store.findUserById(grant.userId);
    if (!user) throw new DomainError('MCP_AUTH_REQUIRED', 'AI companion sign-in is required');
    if (user.role === 'parent' && !(await this.parentHasPro(user))) {
      throw new DomainError('MCP_PRO_REQUIRED', 'The AI companion requires AllCrew Pro');
    }
    return { user, grant };
  }

  private async assertChildVisible(user: UserRecord, childId: string): Promise<ChildRecord> {
    const child = await this.requireChild(childId);
    if (user.role === 'parent') {
      if (child.parentUserId !== user.id) throw new DomainError('OTHER_FAMILY', 'That belongs to another family');
      return child;
    }
    const membership = await this.store.findMembership(child.organizationId, user.id);
    if (!membership || membership.role !== 'leader') {
      throw new DomainError('OTHER_FAMILY', 'That belongs to another family');
    }
    return child;
  }

  private async asUser<T>(user: UserRecord, action: (token: string) => Promise<T>): Promise<T> {
    const token = this.deps.newToken();
    await this.store.insertAuthSession({ token, userId: user.id, createdAt: this.deps.now() });
    return action(token);
  }

  private async requireUser(token: string): Promise<UserRecord> {
    const session = await this.store.findAuthSession(token);
    if (!session) throw new DomainError('AUTH_REQUIRED', 'Sign in is required');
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
      if (!existing) return code;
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

function byStartThenName<T extends { startsAt: string; name: string }>(left: T, right: T): number {
  return left.startsAt.localeCompare(right.startsAt) || left.name.localeCompare(right.name);
}

