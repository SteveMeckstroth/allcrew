import type { Store } from './store.ts';
import type {
  AssignmentRecord,
  AuthSessionRecord,
  BookingRecord,
  OauthAuthorizationCodeRecord,
  OauthClientRecord,
  OauthGrantRecord,
  ChecklistCheckRecord,
  ChecklistItemRecord,
  ChecklistRecord,
  ChildRecord,
  EntitlementRecord,
  EventRecord,
  MembershipRecord,
  OrganizationRecord,
  PracticeRecord,
  RoomRecord,
  SlotRecord,
  SubgroupRecord,
  UserRecord,
} from './types.ts';

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class MemoryStore implements Store {
  private readonly users: UserRecord[] = [];
  private readonly sessions: AuthSessionRecord[] = [];
  private readonly oauthGrants: OauthGrantRecord[] = [];
  private readonly oauthClients: OauthClientRecord[] = [];
  private readonly authorizationCodes: OauthAuthorizationCodeRecord[] = [];
  private readonly organizations: OrganizationRecord[] = [];
  private readonly memberships: MembershipRecord[] = [];
  private readonly children: ChildRecord[] = [];
  private readonly events: EventRecord[] = [];
  private readonly subgroups: SubgroupRecord[] = [];
  private readonly assignments: AssignmentRecord[] = [];
  private readonly practices: PracticeRecord[] = [];
  private readonly checklists: ChecklistRecord[] = [];
  private readonly checklistItems: ChecklistItemRecord[] = [];
  private readonly checks: ChecklistCheckRecord[] = [];
  private readonly rooms: RoomRecord[] = [];
  private readonly slots: SlotRecord[] = [];
  private readonly bookings: BookingRecord[] = [];
  private readonly entitlements: EntitlementRecord[] = [];

  async insertUser(user: UserRecord): Promise<void> {
    this.users.push(clone(user));
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    return clone(this.users.find((user) => user.email === email) ?? null);
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    return clone(this.users.find((user) => user.id === id) ?? null);
  }

  async insertAuthSession(session: AuthSessionRecord): Promise<void> {
    this.sessions.push(clone(session));
  }

  async findAuthSession(token: string): Promise<AuthSessionRecord | null> {
    return clone(this.sessions.find((session) => session.token === token) ?? null);
  }

  async insertOauthGrant(grant: OauthGrantRecord): Promise<void> {
    this.oauthGrants.push(clone(grant));
  }

  async findOauthGrant(token: string): Promise<OauthGrantRecord | null> {
    return clone(this.oauthGrants.find((grant) => grant.token === token) ?? null);
  }

  async findOauthGrantByRefreshToken(refreshToken: string): Promise<OauthGrantRecord | null> {
    return clone(this.oauthGrants.find((grant) => grant.refreshToken === refreshToken) ?? null);
  }

  async revokeOauthGrant(token: string, revokedAt: string): Promise<void> {
    const grant = this.oauthGrants.find((existing) => existing.token === token);
    if (grant) grant.revokedAt = revokedAt;
  }

  async insertOauthClient(client: OauthClientRecord): Promise<void> {
    this.oauthClients.push(clone(client));
  }

  async findOauthClient(clientId: string): Promise<OauthClientRecord | null> {
    return clone(this.oauthClients.find((client) => client.clientId === clientId) ?? null);
  }

  async insertAuthorizationCode(code: OauthAuthorizationCodeRecord): Promise<void> {
    this.authorizationCodes.push(clone(code));
  }

  async findAuthorizationCode(code: string): Promise<OauthAuthorizationCodeRecord | null> {
    return clone(this.authorizationCodes.find((existing) => existing.code === code) ?? null);
  }

  async markAuthorizationCodeUsed(code: string, usedAt: string): Promise<void> {
    const existing = this.authorizationCodes.find((candidate) => candidate.code === code);
    if (existing) existing.usedAt = usedAt;
  }

  async insertOrganization(org: OrganizationRecord): Promise<void> {
    this.organizations.push(clone(org));
  }

  async findOrganizationById(id: string): Promise<OrganizationRecord | null> {
    return clone(this.organizations.find((org) => org.id === id) ?? null);
  }

  async findOrganizationByInviteCode(code: string): Promise<OrganizationRecord | null> {
    return clone(this.organizations.find((org) => org.inviteCode === code) ?? null);
  }

  async insertMembership(membership: MembershipRecord): Promise<void> {
    this.memberships.push(clone(membership));
  }

  async findMembership(organizationId: string, userId: string): Promise<MembershipRecord | null> {
    return clone(
      this.memberships.find((membership) => membership.organizationId === organizationId && membership.userId === userId) ??
        null,
    );
  }

  async listMembershipsForUser(userId: string): Promise<MembershipRecord[]> {
    return clone(this.memberships.filter((membership) => membership.userId === userId));
  }

  async insertChild(child: ChildRecord): Promise<void> {
    this.children.push(clone(child));
  }

  async findChildById(id: string): Promise<ChildRecord | null> {
    return clone(this.children.find((child) => child.id === id) ?? null);
  }

  async listChildrenForParent(parentUserId: string): Promise<ChildRecord[]> {
    return clone(this.children.filter((child) => child.parentUserId === parentUserId));
  }

  async insertEvent(event: EventRecord): Promise<void> {
    this.events.push(clone(event));
  }

  async findEventById(id: string): Promise<EventRecord | null> {
    return clone(this.events.find((event) => event.id === id) ?? null);
  }

  async listEventsForOrganization(organizationId: string): Promise<EventRecord[]> {
    return clone(this.events.filter((event) => event.organizationId === organizationId));
  }

  async insertSubgroup(subgroup: SubgroupRecord): Promise<void> {
    this.subgroups.push(clone(subgroup));
  }

  async findSubgroupById(id: string): Promise<SubgroupRecord | null> {
    return clone(this.subgroups.find((subgroup) => subgroup.id === id) ?? null);
  }

  async listSubgroupsForOrganization(organizationId: string): Promise<SubgroupRecord[]> {
    return clone(this.subgroups.filter((subgroup) => subgroup.organizationId === organizationId));
  }

  async upsertAssignment(assignment: AssignmentRecord): Promise<void> {
    const index = this.assignments.findIndex(
      (existing) => existing.subgroupId === assignment.subgroupId && existing.childId === assignment.childId,
    );
    if (index >= 0) this.assignments[index] = clone(assignment);
    else this.assignments.push(clone(assignment));
  }

  async listAssignmentsForSubgroup(subgroupId: string): Promise<AssignmentRecord[]> {
    return clone(this.assignments.filter((assignment) => assignment.subgroupId === subgroupId));
  }

  async listAssignmentsForChild(childId: string): Promise<AssignmentRecord[]> {
    return clone(this.assignments.filter((assignment) => assignment.childId === childId));
  }

  async insertPractice(practice: PracticeRecord): Promise<void> {
    this.practices.push(clone(practice));
  }

  async listPracticesForSubgroup(subgroupId: string): Promise<PracticeRecord[]> {
    return clone(this.practices.filter((practice) => practice.subgroupId === subgroupId));
  }

  async insertChecklist(checklist: ChecklistRecord): Promise<void> {
    this.checklists.push(clone(checklist));
  }

  async findChecklistById(id: string): Promise<ChecklistRecord | null> {
    return clone(this.checklists.find((checklist) => checklist.id === id) ?? null);
  }

  async insertChecklistItem(item: ChecklistItemRecord): Promise<void> {
    this.checklistItems.push(clone(item));
  }

  async findChecklistItem(id: string): Promise<ChecklistItemRecord | null> {
    return clone(this.checklistItems.find((item) => item.id === id) ?? null);
  }

  async listChecklistItems(checklistId: string): Promise<ChecklistItemRecord[]> {
    return clone(this.checklistItems.filter((item) => item.checklistId === checklistId));
  }

  async upsertChecklistCheck(check: ChecklistCheckRecord): Promise<void> {
    const index = this.checks.findIndex((existing) => existing.itemId === check.itemId && existing.childId === check.childId);
    if (index >= 0) this.checks[index] = clone(check);
    else this.checks.push(clone(check));
  }

  async findChecklistCheck(itemId: string, childId: string): Promise<ChecklistCheckRecord | null> {
    return clone(this.checks.find((check) => check.itemId === itemId && check.childId === childId) ?? null);
  }

  async insertRoom(room: RoomRecord): Promise<void> {
    this.rooms.push(clone(room));
  }

  async findRoomById(id: string): Promise<RoomRecord | null> {
    return clone(this.rooms.find((room) => room.id === id) ?? null);
  }

  async findRoomByName(organizationId: string, name: string): Promise<RoomRecord | null> {
    return clone(this.rooms.find((room) => room.organizationId === organizationId && room.name === name) ?? null);
  }

  async insertSlot(slot: SlotRecord): Promise<void> {
    this.slots.push(clone(slot));
  }

  async findSlotById(id: string): Promise<SlotRecord | null> {
    return clone(this.slots.find((slot) => slot.id === id) ?? null);
  }

  async updateSlotStatus(id: string, status: SlotRecord['status']): Promise<void> {
    const slot = this.slots.find((existing) => existing.id === id);
    if (slot) slot.status = status;
  }

  async listSlots(): Promise<SlotRecord[]> {
    return clone(this.slots);
  }

  async insertBooking(booking: BookingRecord): Promise<void> {
    this.bookings.push(clone(booking));
  }

  async updateBookingDriverOverlap(id: string, driverOverlap: boolean): Promise<void> {
    const booking = this.bookings.find((existing) => existing.id === id);
    if (booking) booking.driverOverlap = driverOverlap;
  }

  async findBookingBySlotId(slotId: string): Promise<BookingRecord | null> {
    return clone(this.bookings.find((booking) => booking.slotId === slotId) ?? null);
  }

  async listBookings(): Promise<BookingRecord[]> {
    return clone(this.bookings);
  }

  async upsertEntitlement(entitlement: EntitlementRecord): Promise<void> {
    const index = this.entitlements.findIndex((existing) => existing.userId === entitlement.userId);
    if (index >= 0) this.entitlements[index] = clone(entitlement);
    else this.entitlements.push(clone(entitlement));
  }

  async findEntitlement(userId: string): Promise<EntitlementRecord | null> {
    return clone(this.entitlements.find((entitlement) => entitlement.userId === userId) ?? null);
  }
}
