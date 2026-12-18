import type { Store } from './store.ts';
import type {
  AssignmentRecord,
  AuthSessionRecord,
  BookingRecord,
  ChecklistCategory,
  ChecklistCheckRecord,
  ChecklistItemRecord,
  ChecklistOwnerType,
  ChecklistRecord,
  ChildLinkRecord,
  ChildRecord,
  EntitlementRecord,
  EntitlementSource,
  EntitlementStatus,
  OauthAuthorizationCodeRecord,
  OauthClientRecord,
  OauthGrantRecord,
  EventKind,
  EventRecord,
  InviteKind,
  InviteRecord,
  MembershipRecord,
  MembershipRole,
  OrganizationRecord,
  OrganizationType,
  PracticeRecord,
  Role,
  RoomRecord,
  SlotRecord,
  SlotStatus,
  SubgroupKind,
  SubgroupRecord,
  UserRecord,
} from './types.ts';

type Sql = string | number | null;

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  password_salt: string;
  role: Role;
  created_at: string;
}

interface SessionRow {
  token: string;
  user_id: string;
  created_at: string;
  device_id: string | null;
  last_refreshed_at: string | null;
  refresh_seq: number;
  revoked_at: string | null;
}

interface OrganizationRow {
  id: string;
  name: string;
  type: OrganizationType;
  invite_code: string;
  created_by: string;
  created_at: string;
}

interface MembershipRow {
  organization_id: string;
  user_id: string;
  role: MembershipRole;
  created_at: string;
}

interface ChildRow {
  id: string;
  parent_user_id: string;
  organization_id: string;
  name: string;
  birth_date: string;
  created_at: string;
  created_by: string | null;
  has_parent_link: number;
}

interface ChildLinkRow {
  child_id: string;
  user_id: string;
  created_at: string;
}

interface InviteRow {
  id: string;
  code: string;
  kind: InviteKind;
  organization_id: string;
  child_id: string | null;
  created_by: string;
  redeemed_by: string | null;
  redeemed_at: string | null;
  created_at: string;
}

interface EventRow {
  id: string;
  organization_id: string;
  name: string;
  kind: EventKind;
  starts_at: string;
  ends_at: string;
  location: string;
  created_at: string;
}

interface SubgroupRow {
  id: string;
  organization_id: string;
  name: string;
  kind: SubgroupKind;
  created_at: string;
}

interface AssignmentRow {
  subgroup_id: string;
  child_id: string;
  position: string;
}

interface PracticeRow {
  id: string;
  subgroup_id: string;
  starts_at: string;
  ends_at: string;
  location: string;
  created_at: string;
}

interface ChecklistRow {
  id: string;
  owner_type: ChecklistOwnerType;
  owner_id: string;
  category: ChecklistCategory;
  title: string;
  created_at: string;
}

interface ChecklistItemRow {
  id: string;
  checklist_id: string;
  label: string;
  sort_order: number;
}

interface CheckRow {
  item_id: string;
  child_id: string;
  completed: number;
  updated_at: string;
}

interface RoomRow {
  id: string;
  organization_id: string;
  name: string;
}

interface SlotRow {
  id: string;
  organization_id: string;
  coach_user_id: string;
  room_id: string;
  starts_at: string;
  ends_at: string;
  status: SlotStatus;
  created_at: string;
}

interface BookingRow {
  id: string;
  slot_id: string;
  child_id: string;
  parent_user_id: string;
  driver_name: string;
  driver_overlap: number;
  created_at: string;
}

interface OauthClientRow {
  client_id: string;
  client_name: string;
  redirect_uris: string;
  token_endpoint_auth_method: 'none';
  created_at: string;
}

interface OauthCodeRow {
  code: string;
  client_id: string;
  user_id: string;
  redirect_uri: string;
  code_challenge: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

interface OauthGrantRow {
  token: string;
  user_id: string;
  client_id: string | null;
  client_name: string;
  refresh_token: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

interface EntitlementRow {
  user_id: string;
  entitlement_id: string;
  source: EntitlementSource;
  status: EntitlementStatus;
  ends_at: string;
  updated_at: string;
}

function bit(value: boolean): number {
  return value ? 1 : 0;
}

export class D1Store implements Store {
  constructor(private readonly db: D1Database) {}

  private async first<T>(sql: string, params: Sql[] = []): Promise<T | null> {
    const statement = params.length > 0 ? this.db.prepare(sql).bind(...params) : this.db.prepare(sql);
    const row = await statement.first<T>();
    return row ?? null;
  }

  private async all<T>(sql: string, params: Sql[] = []): Promise<T[]> {
    const statement = params.length > 0 ? this.db.prepare(sql).bind(...params) : this.db.prepare(sql);
    const result = await statement.all<T>();
    return result.results;
  }

  private async run(sql: string, params: Sql[]): Promise<void> {
    await this.db.prepare(sql).bind(...params).run();
  }

  async insertUser(user: UserRecord): Promise<void> {
    await this.run(
      `INSERT INTO users (id, name, email, password_hash, password_salt, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [user.id, user.name, user.email, user.passwordHash, user.passwordSalt, user.role, user.createdAt],
    );
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const row = await this.first<UserRow>('SELECT * FROM users WHERE email = ?', [email]);
    return row ? mapUser(row) : null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const row = await this.first<UserRow>('SELECT * FROM users WHERE id = ?', [id]);
    return row ? mapUser(row) : null;
  }

  async insertAuthSession(session: AuthSessionRecord): Promise<void> {
    await this.run(
      `INSERT INTO auth_sessions (
         token, user_id, created_at, device_id, last_refreshed_at, refresh_seq, revoked_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        session.token,
        session.userId,
        session.createdAt,
        session.deviceId,
        session.lastRefreshedAt,
        session.refreshSeq,
        session.revokedAt,
      ],
    );
  }

  async findAuthSession(token: string): Promise<AuthSessionRecord | null> {
    const row = await this.first<SessionRow>('SELECT * FROM auth_sessions WHERE token = ?', [token]);
    return row ? mapSession(row) : null;
  }

  async listAuthSessionsForUser(userId: string): Promise<AuthSessionRecord[]> {
    const rows = await this.all<SessionRow>('SELECT * FROM auth_sessions WHERE user_id = ?', [userId]);
    return rows.map(mapSession);
  }

  async revokeAuthSession(token: string, revokedAt: string): Promise<void> {
    await this.run('UPDATE auth_sessions SET revoked_at = ? WHERE token = ? AND revoked_at IS NULL', [revokedAt, token]);
  }

  async nextRefreshSeq(userId: string): Promise<number> {
    const row = await this.first<{ seq: number | null }>(
      'SELECT MAX(refresh_seq) AS seq FROM auth_sessions WHERE user_id = ?',
      [userId],
    );
    return Number(row?.seq ?? 0) + 1;
  }

  async insertOauthGrant(grant: OauthGrantRecord): Promise<void> {
    await this.run(
      `INSERT INTO oauth_grants (
         token, user_id, client_id, client_name, refresh_token, expires_at, revoked_at, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        grant.token,
        grant.userId,
        grant.clientId,
        grant.clientName,
        grant.refreshToken,
        grant.expiresAt,
        grant.revokedAt,
        grant.createdAt,
      ],
    );
  }

  async findOauthGrant(token: string): Promise<OauthGrantRecord | null> {
    const row = await this.first<OauthGrantRow>('SELECT * FROM oauth_grants WHERE token = ?', [token]);
    return row ? mapOauthGrant(row) : null;
  }

  async findOauthGrantByRefreshToken(refreshToken: string): Promise<OauthGrantRecord | null> {
    const row = await this.first<OauthGrantRow>('SELECT * FROM oauth_grants WHERE refresh_token = ?', [refreshToken]);
    return row ? mapOauthGrant(row) : null;
  }

  async revokeOauthGrant(token: string, revokedAt: string): Promise<void> {
    await this.run('UPDATE oauth_grants SET revoked_at = ? WHERE token = ?', [revokedAt, token]);
  }

  async insertOauthClient(client: OauthClientRecord): Promise<void> {
    await this.run(
      `INSERT INTO oauth_clients (client_id, client_name, redirect_uris, token_endpoint_auth_method, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [client.clientId, client.clientName, JSON.stringify(client.redirectUris), client.tokenEndpointAuthMethod, client.createdAt],
    );
  }

  async findOauthClient(clientId: string): Promise<OauthClientRecord | null> {
    const row = await this.first<OauthClientRow>('SELECT * FROM oauth_clients WHERE client_id = ?', [clientId]);
    if (!row) return null;
    const redirectUris = JSON.parse(row.redirect_uris) as unknown;
    if (!Array.isArray(redirectUris) || redirectUris.some((uri) => typeof uri !== 'string')) return null;
    return {
      clientId: row.client_id,
      clientName: row.client_name,
      redirectUris,
      tokenEndpointAuthMethod: 'none',
      createdAt: row.created_at,
    };
  }

  async insertAuthorizationCode(code: OauthAuthorizationCodeRecord): Promise<void> {
    await this.run(
      `INSERT INTO oauth_authorization_codes (
         code, client_id, user_id, redirect_uri, code_challenge, expires_at, used_at, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [code.code, code.clientId, code.userId, code.redirectUri, code.codeChallenge, code.expiresAt, code.usedAt, code.createdAt],
    );
  }

  async findAuthorizationCode(code: string): Promise<OauthAuthorizationCodeRecord | null> {
    const row = await this.first<OauthCodeRow>('SELECT * FROM oauth_authorization_codes WHERE code = ?', [code]);
    return row
      ? {
          code: row.code,
          clientId: row.client_id,
          userId: row.user_id,
          redirectUri: row.redirect_uri,
          codeChallenge: row.code_challenge,
          expiresAt: row.expires_at,
          usedAt: row.used_at,
          createdAt: row.created_at,
        }
      : null;
  }

  async markAuthorizationCodeUsed(code: string, usedAt: string): Promise<void> {
    await this.run('UPDATE oauth_authorization_codes SET used_at = ? WHERE code = ?', [usedAt, code]);
  }

  async insertOrganization(org: OrganizationRecord): Promise<void> {
    await this.run(
      `INSERT INTO organizations (id, name, type, invite_code, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [org.id, org.name, org.type, org.inviteCode, org.createdBy, org.createdAt],
    );
  }

  async findOrganizationById(id: string): Promise<OrganizationRecord | null> {
    const row = await this.first<OrganizationRow>('SELECT * FROM organizations WHERE id = ?', [id]);
    return row ? mapOrganization(row) : null;
  }

  async findOrganizationByInviteCode(code: string): Promise<OrganizationRecord | null> {
    const row = await this.first<OrganizationRow>('SELECT * FROM organizations WHERE invite_code = ?', [code]);
    return row ? mapOrganization(row) : null;
  }

  async listOrganizationsCreatedBy(userId: string): Promise<OrganizationRecord[]> {
    const rows = await this.all<OrganizationRow>('SELECT * FROM organizations WHERE created_by = ?', [userId]);
    return rows.map(mapOrganization);
  }

  async insertMembership(membership: MembershipRecord): Promise<void> {
    await this.run(
      `INSERT INTO memberships (organization_id, user_id, role, created_at) VALUES (?, ?, ?, ?)`,
      [membership.organizationId, membership.userId, membership.role, membership.createdAt],
    );
  }

  async findMembership(organizationId: string, userId: string): Promise<MembershipRecord | null> {
    const row = await this.first<MembershipRow>(
      `SELECT * FROM memberships
       WHERE organization_id = ? AND user_id = ?
       ORDER BY CASE role WHEN 'leader' THEN 0 ELSE 1 END
       LIMIT 1`,
      [organizationId, userId],
    );
    return row ? mapMembership(row) : null;
  }

  async findMembershipRole(
    organizationId: string,
    userId: string,
    role: MembershipRole,
  ): Promise<MembershipRecord | null> {
    const row = await this.first<MembershipRow>(
      'SELECT * FROM memberships WHERE organization_id = ? AND user_id = ? AND role = ?',
      [organizationId, userId, role],
    );
    return row ? mapMembership(row) : null;
  }

  async listMembershipsForUser(userId: string): Promise<MembershipRecord[]> {
    const rows = await this.all<MembershipRow>('SELECT * FROM memberships WHERE user_id = ?', [userId]);
    return rows.map(mapMembership);
  }

  async listMembershipsForOrganization(organizationId: string): Promise<MembershipRecord[]> {
    const rows = await this.all<MembershipRow>('SELECT * FROM memberships WHERE organization_id = ?', [organizationId]);
    return rows.map(mapMembership);
  }

  async insertChild(child: ChildRecord): Promise<void> {
    const linked = child.parentUserId !== null;
    await this.run(
      `INSERT INTO children (
         id, parent_user_id, organization_id, name, birth_date, created_at, created_by, has_parent_link
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        child.id,
        child.parentUserId ?? child.createdBy,
        child.organizationId,
        child.name,
        child.birthDate,
        child.createdAt,
        child.createdBy,
        bit(linked),
      ],
    );
  }

  async findChildById(id: string): Promise<ChildRecord | null> {
    const row = await this.first<ChildRow>('SELECT * FROM children WHERE id = ?', [id]);
    return row ? mapChild(row) : null;
  }

  async listChildrenForParent(parentUserId: string): Promise<ChildRecord[]> {
    const rows = await this.all<ChildRow>(
      `SELECT children.* FROM children
       INNER JOIN child_links ON child_links.child_id = children.id
       WHERE child_links.user_id = ?`,
      [parentUserId],
    );
    return rows.map(mapChild);
  }

  async listChildrenForOrganization(organizationId: string): Promise<ChildRecord[]> {
    const rows = await this.all<ChildRow>('SELECT * FROM children WHERE organization_id = ? ORDER BY name', [organizationId]);
    return rows.map(mapChild);
  }

  async markChildLinked(childId: string, userId: string): Promise<void> {
    await this.run(
      'UPDATE children SET parent_user_id = ?, has_parent_link = 1 WHERE id = ? AND has_parent_link = 0',
      [userId, childId],
    );
  }

  async insertChildLink(link: ChildLinkRecord): Promise<void> {
    await this.run('INSERT INTO child_links (child_id, user_id, created_at) VALUES (?, ?, ?)', [
      link.childId,
      link.userId,
      link.createdAt,
    ]);
  }

  async findChildLink(childId: string, userId: string): Promise<ChildLinkRecord | null> {
    const row = await this.first<ChildLinkRow>('SELECT * FROM child_links WHERE child_id = ? AND user_id = ?', [childId, userId]);
    return row ? mapChildLink(row) : null;
  }

  async listChildLinksForChild(childId: string): Promise<ChildLinkRecord[]> {
    const rows = await this.all<ChildLinkRow>('SELECT * FROM child_links WHERE child_id = ? ORDER BY created_at', [childId]);
    return rows.map(mapChildLink);
  }

  async listChildLinksForUser(userId: string): Promise<ChildLinkRecord[]> {
    const rows = await this.all<ChildLinkRow>('SELECT * FROM child_links WHERE user_id = ?', [userId]);
    return rows.map(mapChildLink);
  }

  async insertInvite(invite: InviteRecord): Promise<void> {
    await this.run(
      `INSERT INTO invites (
         id, code, kind, organization_id, child_id, created_by, redeemed_by, redeemed_at, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        invite.id,
        invite.code,
        invite.kind,
        invite.organizationId,
        invite.childId,
        invite.createdBy,
        invite.redeemedBy,
        invite.redeemedAt,
        invite.createdAt,
      ],
    );
  }

  async findInviteByCode(code: string): Promise<InviteRecord | null> {
    const row = await this.first<InviteRow>('SELECT * FROM invites WHERE code = ?', [code]);
    return row ? mapInvite(row) : null;
  }

  async findInviteById(id: string): Promise<InviteRecord | null> {
    const row = await this.first<InviteRow>('SELECT * FROM invites WHERE id = ?', [id]);
    return row ? mapInvite(row) : null;
  }

  async markInviteRedeemed(id: string, userId: string, redeemedAt: string): Promise<void> {
    await this.run(
      'UPDATE invites SET redeemed_by = ?, redeemed_at = ? WHERE id = ? AND redeemed_by IS NULL',
      [userId, redeemedAt, id],
    );
  }

  async insertEvent(event: EventRecord): Promise<void> {
    await this.run(
      `INSERT INTO events (id, organization_id, name, kind, starts_at, ends_at, location, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [event.id, event.organizationId, event.name, event.kind, event.startsAt, event.endsAt, event.location, event.createdAt],
    );
  }

  async findEventById(id: string): Promise<EventRecord | null> {
    const row = await this.first<EventRow>('SELECT * FROM events WHERE id = ?', [id]);
    return row ? mapEvent(row) : null;
  }

  async listEventsForOrganization(organizationId: string): Promise<EventRecord[]> {
    const rows = await this.all<EventRow>('SELECT * FROM events WHERE organization_id = ? ORDER BY starts_at', [organizationId]);
    return rows.map(mapEvent);
  }

  async insertSubgroup(subgroup: SubgroupRecord): Promise<void> {
    await this.run(
      `INSERT INTO subgroups (id, organization_id, name, kind, created_at) VALUES (?, ?, ?, ?, ?)`,
      [subgroup.id, subgroup.organizationId, subgroup.name, subgroup.kind, subgroup.createdAt],
    );
  }

  async findSubgroupById(id: string): Promise<SubgroupRecord | null> {
    const row = await this.first<SubgroupRow>('SELECT * FROM subgroups WHERE id = ?', [id]);
    return row ? mapSubgroup(row) : null;
  }

  async listSubgroupsForOrganization(organizationId: string): Promise<SubgroupRecord[]> {
    const rows = await this.all<SubgroupRow>('SELECT * FROM subgroups WHERE organization_id = ?', [organizationId]);
    return rows.map(mapSubgroup);
  }

  async upsertAssignment(assignment: AssignmentRecord): Promise<void> {
    await this.run(
      `INSERT INTO subgroup_assignments (subgroup_id, child_id, position) VALUES (?, ?, ?)
       ON CONFLICT (subgroup_id, child_id) DO UPDATE SET position = excluded.position`,
      [assignment.subgroupId, assignment.childId, assignment.position],
    );
  }

  async listAssignmentsForSubgroup(subgroupId: string): Promise<AssignmentRecord[]> {
    const rows = await this.all<AssignmentRow>('SELECT * FROM subgroup_assignments WHERE subgroup_id = ?', [subgroupId]);
    return rows.map(mapAssignment);
  }

  async listAssignmentsForChild(childId: string): Promise<AssignmentRecord[]> {
    const rows = await this.all<AssignmentRow>('SELECT * FROM subgroup_assignments WHERE child_id = ?', [childId]);
    return rows.map(mapAssignment);
  }

  async insertPractice(practice: PracticeRecord): Promise<void> {
    await this.run(
      `INSERT INTO practices (id, subgroup_id, starts_at, ends_at, location, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [practice.id, practice.subgroupId, practice.startsAt, practice.endsAt, practice.location, practice.createdAt],
    );
  }

  async listPracticesForSubgroup(subgroupId: string): Promise<PracticeRecord[]> {
    const rows = await this.all<PracticeRow>('SELECT * FROM practices WHERE subgroup_id = ? ORDER BY starts_at', [subgroupId]);
    return rows.map(mapPractice);
  }

  async insertChecklist(checklist: ChecklistRecord): Promise<void> {
    await this.run(
      `INSERT INTO checklists (id, owner_type, owner_id, category, title, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [checklist.id, checklist.ownerType, checklist.ownerId, checklist.category, checklist.title, checklist.createdAt],
    );
  }

  async findChecklistById(id: string): Promise<ChecklistRecord | null> {
    const row = await this.first<ChecklistRow>('SELECT * FROM checklists WHERE id = ?', [id]);
    return row ? mapChecklist(row) : null;
  }

  async listChecklistsForOwner(ownerType: ChecklistRecord['ownerType'], ownerId: string): Promise<ChecklistRecord[]> {
    const rows = await this.all<ChecklistRow>(
      'SELECT * FROM checklists WHERE owner_type = ? AND owner_id = ? ORDER BY created_at',
      [ownerType, ownerId],
    );
    return rows.map(mapChecklist);
  }

  async insertChecklistItem(item: ChecklistItemRecord): Promise<void> {
    await this.run(
      `INSERT INTO checklist_items (id, checklist_id, label, sort_order) VALUES (?, ?, ?, ?)`,
      [item.id, item.checklistId, item.label, item.sortOrder],
    );
  }

  async findChecklistItem(id: string): Promise<ChecklistItemRecord | null> {
    const row = await this.first<ChecklistItemRow>('SELECT * FROM checklist_items WHERE id = ?', [id]);
    return row ? mapChecklistItem(row) : null;
  }

  async listChecklistItems(checklistId: string): Promise<ChecklistItemRecord[]> {
    const rows = await this.all<ChecklistItemRow>(
      'SELECT * FROM checklist_items WHERE checklist_id = ? ORDER BY sort_order',
      [checklistId],
    );
    return rows.map(mapChecklistItem);
  }

  async upsertChecklistCheck(check: ChecklistCheckRecord): Promise<void> {
    await this.run(
      `INSERT INTO checklist_checks (item_id, child_id, completed, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (item_id, child_id) DO UPDATE SET completed = excluded.completed, updated_at = excluded.updated_at`,
      [check.itemId, check.childId, bit(check.completed), check.updatedAt],
    );
  }

  async findChecklistCheck(itemId: string, childId: string): Promise<ChecklistCheckRecord | null> {
    const row = await this.first<CheckRow>('SELECT * FROM checklist_checks WHERE item_id = ? AND child_id = ?', [itemId, childId]);
    return row ? mapCheck(row) : null;
  }

  async insertRoom(room: RoomRecord): Promise<void> {
    await this.run('INSERT INTO rooms (id, organization_id, name) VALUES (?, ?, ?)', [room.id, room.organizationId, room.name]);
  }

  async findRoomById(id: string): Promise<RoomRecord | null> {
    const row = await this.first<RoomRow>('SELECT * FROM rooms WHERE id = ?', [id]);
    return row ? { id: row.id, organizationId: row.organization_id, name: row.name } : null;
  }

  async findRoomByName(organizationId: string, name: string): Promise<RoomRecord | null> {
    const row = await this.first<RoomRow>('SELECT * FROM rooms WHERE organization_id = ? AND name = ?', [organizationId, name]);
    return row ? { id: row.id, organizationId: row.organization_id, name: row.name } : null;
  }

  async insertSlot(slot: SlotRecord): Promise<void> {
    await this.run(
      `INSERT INTO session_slots (id, organization_id, coach_user_id, room_id, starts_at, ends_at, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [slot.id, slot.organizationId, slot.coachUserId, slot.roomId, slot.startsAt, slot.endsAt, slot.status, slot.createdAt],
    );
  }

  async findSlotById(id: string): Promise<SlotRecord | null> {
    const row = await this.first<SlotRow>('SELECT * FROM session_slots WHERE id = ?', [id]);
    return row ? mapSlot(row) : null;
  }

  async updateSlotStatus(id: string, status: SlotStatus): Promise<void> {
    await this.run('UPDATE session_slots SET status = ? WHERE id = ?', [status, id]);
  }

  async listSlots(): Promise<SlotRecord[]> {
    const rows = await this.all<SlotRow>('SELECT * FROM session_slots');
    return rows.map(mapSlot);
  }

  async insertBooking(booking: BookingRecord): Promise<void> {
    await this.run(
      `INSERT INTO session_bookings (id, slot_id, child_id, parent_user_id, driver_name, driver_overlap, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        booking.id,
        booking.slotId,
        booking.childId,
        booking.parentUserId,
        booking.driverName,
        bit(booking.driverOverlap),
        booking.createdAt,
      ],
    );
  }

  async updateBookingDriverOverlap(id: string, driverOverlap: boolean): Promise<void> {
    await this.run('UPDATE session_bookings SET driver_overlap = ? WHERE id = ?', [bit(driverOverlap), id]);
  }

  async findBookingBySlotId(slotId: string): Promise<BookingRecord | null> {
    const row = await this.first<BookingRow>('SELECT * FROM session_bookings WHERE slot_id = ?', [slotId]);
    return row ? mapBooking(row) : null;
  }

  async listBookings(): Promise<BookingRecord[]> {
    const rows = await this.all<BookingRow>('SELECT * FROM session_bookings');
    return rows.map(mapBooking);
  }

  async upsertEntitlement(entitlement: EntitlementRecord): Promise<void> {
    await this.run(
      `INSERT INTO entitlements (user_id, entitlement_id, source, status, ends_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET
         entitlement_id = excluded.entitlement_id,
         source = excluded.source,
         status = excluded.status,
         ends_at = excluded.ends_at,
         updated_at = excluded.updated_at`,
      [
        entitlement.userId,
        entitlement.entitlementId,
        entitlement.source,
        entitlement.status,
        entitlement.endsAt,
        entitlement.updatedAt,
      ],
    );
  }

  async findEntitlement(userId: string): Promise<EntitlementRecord | null> {
    const row = await this.first<EntitlementRow>('SELECT * FROM entitlements WHERE user_id = ?', [userId]);
    return row
      ? {
          userId: row.user_id,
          entitlementId: row.entitlement_id,
          source: row.source,
          status: row.status,
          endsAt: row.ends_at,
          updatedAt: row.updated_at,
        }
      : null;
  }
}

function mapOauthGrant(row: OauthGrantRow): OauthGrantRecord {
  return {
    token: row.token,
    userId: row.user_id,
    clientId: row.client_id,
    clientName: row.client_name,
    refreshToken: row.refresh_token,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    createdAt: row.created_at,
  };
}

function mapUser(row: UserRow): UserRecord {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    passwordSalt: row.password_salt,
    role: row.role,
    createdAt: row.created_at,
  };
}

function mapOrganization(row: OrganizationRow): OrganizationRecord {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    inviteCode: row.invite_code,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

function mapMembership(row: MembershipRow): MembershipRecord {
  return {
    organizationId: row.organization_id,
    userId: row.user_id,
    role: row.role,
    createdAt: row.created_at,
  };
}

function mapSession(row: SessionRow): AuthSessionRecord {
  return {
    token: row.token,
    userId: row.user_id,
    createdAt: row.created_at,
    deviceId: row.device_id,
    lastRefreshedAt: row.last_refreshed_at ?? row.created_at,
    refreshSeq: row.refresh_seq ?? 0,
    revokedAt: row.revoked_at,
  };
}

function mapChild(row: ChildRow): ChildRecord {
  const linked = Number(row.has_parent_link) === 1;
  return {
    id: row.id,
    parentUserId: linked ? row.parent_user_id : null,
    createdBy: row.created_by ?? row.parent_user_id,
    organizationId: row.organization_id,
    name: row.name,
    birthDate: row.birth_date,
    createdAt: row.created_at,
  };
}

function mapChildLink(row: ChildLinkRow): ChildLinkRecord {
  return { childId: row.child_id, userId: row.user_id, createdAt: row.created_at };
}

function mapInvite(row: InviteRow): InviteRecord {
  return {
    id: row.id,
    code: row.code,
    kind: row.kind,
    organizationId: row.organization_id,
    childId: row.child_id,
    createdBy: row.created_by,
    redeemedBy: row.redeemed_by,
    redeemedAt: row.redeemed_at,
    createdAt: row.created_at,
  };
}

function mapEvent(row: EventRow): EventRecord {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    kind: row.kind,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    location: row.location,
    createdAt: row.created_at,
  };
}

function mapSubgroup(row: SubgroupRow): SubgroupRecord {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    kind: row.kind,
    createdAt: row.created_at,
  };
}

function mapAssignment(row: AssignmentRow): AssignmentRecord {
  return { subgroupId: row.subgroup_id, childId: row.child_id, position: row.position };
}

function mapPractice(row: PracticeRow): PracticeRecord {
  return {
    id: row.id,
    subgroupId: row.subgroup_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    location: row.location,
    createdAt: row.created_at,
  };
}

function mapChecklist(row: ChecklistRow): ChecklistRecord {
  return {
    id: row.id,
    ownerType: row.owner_type,
    ownerId: row.owner_id,
    category: row.category,
    title: row.title,
    createdAt: row.created_at,
  };
}

function mapChecklistItem(row: ChecklistItemRow): ChecklistItemRecord {
  return { id: row.id, checklistId: row.checklist_id, label: row.label, sortOrder: row.sort_order };
}

function mapCheck(row: CheckRow): ChecklistCheckRecord {
  return { itemId: row.item_id, childId: row.child_id, completed: row.completed === 1, updatedAt: row.updated_at };
}

function mapSlot(row: SlotRow): SlotRecord {
  return {
    id: row.id,
    organizationId: row.organization_id,
    coachUserId: row.coach_user_id,
    roomId: row.room_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapBooking(row: BookingRow): BookingRecord {
  return {
    id: row.id,
    slotId: row.slot_id,
    childId: row.child_id,
    parentUserId: row.parent_user_id,
    driverName: row.driver_name,
    driverOverlap: row.driver_overlap === 1,
    createdAt: row.created_at,
  };
}
