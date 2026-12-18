import { apiRequest } from '@/src/api/client';
import { API_URL } from '@/src/api/config';
import type {
  ChecklistCategory,
  ChecklistOwnerType,
  ChecklistProgress,
  ChecklistView,
  ChildView,
  Entitlement,
  EventKind,
  GroupSchedule,
  HealthBody,
  InviteView,
  MemberOrganization,
  Offering,
  OrganizationType,
  OrganizationView,
  PrivateSessionView,
  PublicUser,
  Role,
  ScheduleEvent,
  SubgroupKind,
  SubgroupView,
  TimelineEntry,
} from '@/src/api/types';

export type HealthStatus = 'checking' | 'connected' | 'degraded' | 'offline';

export interface HealthSnapshot {
  status: HealthStatus;
  label: string;
}

export async function fetchHealth(): Promise<HealthSnapshot> {
  try {
    const response = await fetch(`${API_URL}/health`, { headers: { Accept: 'application/json' } });
    const data = (await response.json()) as HealthBody;
    if (response.ok && data.ok) return { status: 'connected', label: 'API Connected' };
    return { status: 'degraded', label: 'API reachable, database unavailable' };
  } catch {
    return { status: 'offline', label: 'API unreachable' };
  }
}

export const allcrew = {
  signup(input: { name: string; email: string; password: string; role: Role }) {
    return apiRequest<{ user: PublicUser }>('/v1/signup', { body: input });
  },
  login(input: { email: string; password: string; deviceId: string }) {
    return apiRequest<{ token: string; user: PublicUser }>('/v1/login', { body: input });
  },
  offering() {
    return apiRequest<Offering>('/v1/offering');
  },
  entitlements(token: string) {
    return apiRequest<Entitlement>('/v1/entitlements', { token });
  },
  startTrial(token: string) {
    return apiRequest<Entitlement>('/v1/entitlements/trial', { method: 'POST', token, body: {} });
  },
  timeline(token: string) {
    return apiRequest<{ entries: TimelineEntry[] }>('/v1/family/timeline', { token });
  },
  createOrganization(token: string, input: { name: string; type: OrganizationType }) {
    return apiRequest<{ organization: OrganizationView }>('/v1/organizations', { token, body: input });
  },
  listOrganizations(token: string) {
    return apiRequest<{ organizations: MemberOrganization[] }>('/v1/organizations', { token });
  },
  listChildren(token: string) {
    return apiRequest<{ children: ChildView[] }>('/v1/children', { token });
  },
  listRoster(token: string, organizationId: string) {
    return apiRequest<{ children: ChildView[] }>(`/v1/organizations/${encodeURIComponent(organizationId)}/roster`, { token });
  },
  listEvents(token: string, organizationId: string) {
    return apiRequest<{ events: ScheduleEvent[] }>(`/v1/organizations/${encodeURIComponent(organizationId)}/events`, { token });
  },
  listSubgroups(token: string, organizationId: string) {
    return apiRequest<{ subgroups: SubgroupView[] }>(`/v1/organizations/${encodeURIComponent(organizationId)}/subgroups`, {
      token,
    });
  },
  addRosterChild(token: string, organizationId: string, input: { name: string; birthDate: string }) {
    return apiRequest<{ child: ChildView }>(`/v1/organizations/${encodeURIComponent(organizationId)}/roster`, {
      token,
      body: input,
    });
  },
  createFamilyInvite(token: string, organizationId: string, childId: string) {
    return apiRequest<{ invite: InviteView }>(
      `/v1/organizations/${encodeURIComponent(organizationId)}/children/${encodeURIComponent(childId)}/family-invites`,
      { token, body: {} },
    );
  },
  createLeaderInvite(token: string, organizationId: string) {
    return apiRequest<{ invite: InviteView }>(`/v1/organizations/${encodeURIComponent(organizationId)}/leader-invites`, {
      token,
      body: {},
    });
  },
  redeemInvite(token: string, code: string) {
    return apiRequest<{ organization: OrganizationView; invite: InviteView }>('/v1/invites/redeem', {
      token,
      body: { code },
    });
  },
  schedule(token: string, organizationId: string) {
    return apiRequest<GroupSchedule>(`/v1/organizations/${encodeURIComponent(organizationId)}/schedule`, { token });
  },
  scheduleEvent(
    token: string,
    input: { organizationId: string; name: string; kind: EventKind; date: string; start: string; end: string; location: string },
  ) {
    return apiRequest<{ event: ScheduleEvent }>('/v1/events', { token, body: input });
  },
  createSubgroup(token: string, input: { organizationId: string; name: string; kind: SubgroupKind }) {
    return apiRequest<{ subgroup: SubgroupView }>('/v1/subgroups', { token, body: input });
  },
  assignParticipant(token: string, subgroupId: string, childId: string, position: string) {
    return apiRequest<{ ok: true }>(`/v1/subgroups/${encodeURIComponent(subgroupId)}/assignments`, {
      token,
      body: { childId, position },
    });
  },
  schedulePractice(
    token: string,
    subgroupId: string,
    input: { date: string; start: string; end: string; location: string },
  ) {
    return apiRequest<{ practice: { id: string; subgroupId: string; startsAt: string; endsAt: string; location: string } }>(
      `/v1/subgroups/${encodeURIComponent(subgroupId)}/practices`,
      { token, body: input },
    );
  },
  addChecklist(
    token: string,
    input: { ownerType: ChecklistOwnerType; ownerId: string; category: ChecklistCategory; title: string; items: string[] },
  ) {
    return apiRequest<{ checklist: ChecklistView }>('/v1/checklists', { token, body: input });
  },
  setChecklistItem(token: string, itemId: string, childId: string, completed: boolean) {
    return apiRequest<{ ok: true }>(`/v1/checklist-items/${encodeURIComponent(itemId)}/checks`, {
      token,
      body: { childId, completed },
    });
  },
  checklistProgress(token: string, checklistId: string, childId: string) {
    return apiRequest<ChecklistProgress>(`/v1/checklists/${encodeURIComponent(checklistId)}/progress`, {
      token,
      query: { childId },
    });
  },
  listEventChecklists(token: string, eventId: string) {
    return apiRequest<{ checklists: ChecklistView[] }>(`/v1/events/${encodeURIComponent(eventId)}/checklists`, { token });
  },
  listSubgroupChecklists(token: string, subgroupId: string) {
    return apiRequest<{ checklists: ChecklistView[] }>(`/v1/subgroups/${encodeURIComponent(subgroupId)}/checklists`, {
      token,
    });
  },
  listChecklistChildren(token: string, checklistId: string) {
    return apiRequest<{ progress: ChecklistProgress[] }>(`/v1/checklists/${encodeURIComponent(checklistId)}/children`, {
      token,
    });
  },
  postPrivateSession(
    token: string,
    input: { organizationId: string; date: string; start: string; end: string; roomName: string },
  ) {
    return apiRequest<{ session: PrivateSessionView }>('/v1/private-sessions', { token, body: input });
  },
  bookPrivateSession(token: string, sessionId: string, childId: string, driverName: string) {
    return apiRequest<{ session: PrivateSessionView }>(`/v1/private-sessions/${encodeURIComponent(sessionId)}/bookings`, {
      token,
      body: { childId, driverName },
    });
  },
  privateSessions(token: string, organizationId: string) {
    return apiRequest<{ sessions: PrivateSessionView[] }>(
      `/v1/organizations/${encodeURIComponent(organizationId)}/private-sessions`,
      { token },
    );
  },
};
