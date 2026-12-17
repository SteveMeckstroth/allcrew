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

export interface Store {
  insertUser(user: UserRecord): Promise<void>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(id: string): Promise<UserRecord | null>;

  insertAuthSession(session: AuthSessionRecord): Promise<void>;
  findAuthSession(token: string): Promise<AuthSessionRecord | null>;

  insertOauthGrant(grant: OauthGrantRecord): Promise<void>;
  findOauthGrant(token: string): Promise<OauthGrantRecord | null>;
  findOauthGrantByRefreshToken(refreshToken: string): Promise<OauthGrantRecord | null>;
  revokeOauthGrant(token: string, revokedAt: string): Promise<void>;

  insertOauthClient(client: OauthClientRecord): Promise<void>;
  findOauthClient(clientId: string): Promise<OauthClientRecord | null>;

  insertAuthorizationCode(code: OauthAuthorizationCodeRecord): Promise<void>;
  findAuthorizationCode(code: string): Promise<OauthAuthorizationCodeRecord | null>;
  markAuthorizationCodeUsed(code: string, usedAt: string): Promise<void>;

  insertOrganization(org: OrganizationRecord): Promise<void>;
  findOrganizationById(id: string): Promise<OrganizationRecord | null>;
  findOrganizationByInviteCode(code: string): Promise<OrganizationRecord | null>;

  insertMembership(membership: MembershipRecord): Promise<void>;
  findMembership(organizationId: string, userId: string): Promise<MembershipRecord | null>;
  listMembershipsForUser(userId: string): Promise<MembershipRecord[]>;

  insertChild(child: ChildRecord): Promise<void>;
  findChildById(id: string): Promise<ChildRecord | null>;
  listChildrenForParent(parentUserId: string): Promise<ChildRecord[]>;

  insertEvent(event: EventRecord): Promise<void>;
  findEventById(id: string): Promise<EventRecord | null>;
  listEventsForOrganization(organizationId: string): Promise<EventRecord[]>;

  insertSubgroup(subgroup: SubgroupRecord): Promise<void>;
  findSubgroupById(id: string): Promise<SubgroupRecord | null>;
  listSubgroupsForOrganization(organizationId: string): Promise<SubgroupRecord[]>;

  upsertAssignment(assignment: AssignmentRecord): Promise<void>;
  listAssignmentsForSubgroup(subgroupId: string): Promise<AssignmentRecord[]>;
  listAssignmentsForChild(childId: string): Promise<AssignmentRecord[]>;

  insertPractice(practice: PracticeRecord): Promise<void>;
  listPracticesForSubgroup(subgroupId: string): Promise<PracticeRecord[]>;

  insertChecklist(checklist: ChecklistRecord): Promise<void>;
  findChecklistById(id: string): Promise<ChecklistRecord | null>;

  insertChecklistItem(item: ChecklistItemRecord): Promise<void>;
  findChecklistItem(id: string): Promise<ChecklistItemRecord | null>;
  listChecklistItems(checklistId: string): Promise<ChecklistItemRecord[]>;

  upsertChecklistCheck(check: ChecklistCheckRecord): Promise<void>;
  findChecklistCheck(itemId: string, childId: string): Promise<ChecklistCheckRecord | null>;

  insertRoom(room: RoomRecord): Promise<void>;
  findRoomById(id: string): Promise<RoomRecord | null>;
  findRoomByName(organizationId: string, name: string): Promise<RoomRecord | null>;

  insertSlot(slot: SlotRecord): Promise<void>;
  findSlotById(id: string): Promise<SlotRecord | null>;
  updateSlotStatus(id: string, status: SlotRecord['status']): Promise<void>;
  listSlots(): Promise<SlotRecord[]>;

  insertBooking(booking: BookingRecord): Promise<void>;
  updateBookingDriverOverlap(id: string, driverOverlap: boolean): Promise<void>;
  findBookingBySlotId(slotId: string): Promise<BookingRecord | null>;
  listBookings(): Promise<BookingRecord[]>;

  upsertEntitlement(entitlement: EntitlementRecord): Promise<void>;
  findEntitlement(userId: string): Promise<EntitlementRecord | null>;
}
