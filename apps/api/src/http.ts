import { DomainError } from './domain/errors.ts';
import type { AllCrewService } from './domain/service.ts';
import {
  isChecklistCategory,
  isEventKind,
  isOrganizationType,
  isSubgroupKind,
  type Role,
} from './domain/types.ts';
import { handleMcpRequest, isMcpPath } from './mcp-http.ts';
import { assertRevenueCatAuth, parseRevenueCatEvent } from './revenuecat.ts';

const MAX_BODY_BYTES = 1_000_000;

const CORS_HEADERS: Readonly<Record<string, string>> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'Authorization, Content-Type',
  'access-control-max-age': '86400',
};

export interface RequestBindings {
  pingDatabase?: () => Promise<void>;
  revenueCatWebhookAuth?: string;
}

export async function handleRequest(
  request: Request,
  service: AllCrewService,
  bindings: RequestBindings = {},
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();
  if (method === 'OPTIONS') return withCors(new Response(null, { status: 204 }));
  if (isMcpPath(path)) return withCors(await handleMcpRequest(request, service));
  console.log(JSON.stringify({ service: 'allcrew-api', level: 'info', msg: 'request', method, path }));

  try {
    return withCors(await route(request, service, bindings, url, path, method));
  } catch (error) {
    return withCors(toErrorResponse(error, method, path));
  }
}

async function route(
  request: Request,
  service: AllCrewService,
  bindings: RequestBindings,
  url: URL,
  path: string,
  method: string,
): Promise<Response> {
  try {
    if (method === 'GET' && path === '/health') {
      return health(bindings);
    }
    if (method === 'GET' && path === '/v1/offering') {
      return json(service.offering());
    }
    if (method === 'POST' && path === '/v1/signup') {
      const body = await readJson(request);
      const role = requiredRole(body);
      const user = await service.signup({
        name: requiredString(body, 'name'),
        email: requiredString(body, 'email'),
        password: requiredString(body, 'password'),
        role,
      });
      return json({ user }, 201);
    }
    if (method === 'POST' && path === '/v1/login') {
      const body = await readJson(request);
      const deviceId = body.deviceId;
      const session = await service.login({
        email: requiredString(body, 'email'),
        password: requiredString(body, 'password'),
        deviceId: typeof deviceId === 'string' ? deviceId : null,
      });
      return json(session);
    }
    if (method === 'POST' && path === '/v1/webhooks/revenuecat') {
      await assertRevenueCatAuth(request, bindings.revenueCatWebhookAuth);
      const body = await readJson(request);
      const result = await service.applyRevenueCatEvent(parseRevenueCatEvent(body));
      return json({ ok: true, applied: result.applied });
    }

    const token = bearer(request);

    if (method === 'GET' && path === '/v1/entitlements') {
      return json({ entitlementId: 'pro', active: await service.hasProEntitlement(token) });
    }
    if (method === 'POST' && path === '/v1/entitlements/trial') {
      await service.startTrial(token);
      return json({ entitlementId: 'pro', active: await service.hasProEntitlement(token) });
    }
    if (method === 'GET' && path === '/v1/family/timeline') {
      return json({ entries: await service.getFamilyTimeline(token) });
    }
    if (method === 'GET' && path === '/v1/devices') {
      return json({ devices: await service.listActiveDevices(token) });
    }
    if (method === 'GET' && path === '/v1/organizations') {
      return json({ organizations: await service.listOrganizations(token) });
    }
    if (method === 'GET' && path === '/v1/children') {
      return json({ children: await service.listMyChildren(token) });
    }
    if (method === 'POST' && path === '/v1/invites/redeem') {
      const body = await readJson(request);
      const redeemed = await service.redeemInvite(token, requiredString(body, 'code'));
      return json(redeemed);
    }
    if (method === 'POST' && path === '/v1/organizations') {
      const body = await readJson(request);
      const type = requiredString(body, 'type');
      if (!isOrganizationType(type)) throw new DomainError('VALIDATION', 'Unknown organization type');
      const organization = await service.createOrganization(token, { name: requiredString(body, 'name'), type });
      return json({ organization }, 201);
    }
    if (method === 'POST' && path === '/v1/organizations/join') {
      const body = await readJson(request);
      const organization = await service.joinOrganization(token, requiredString(body, 'inviteCode'));
      return json({ organization });
    }

    const leaders = path.match(/^\/v1\/organizations\/([^/]+)\/leaders$/);
    if (method === 'POST' && leaders?.[1]) {
      const body = await readJson(request);
      await service.addLeader(token, decodeURIComponent(leaders[1]), requiredString(body, 'userId'));
      return json({ ok: true }, 201);
    }

    const schedule = path.match(/^\/v1\/organizations\/([^/]+)\/schedule$/);
    if (method === 'GET' && schedule?.[1]) {
      return json(await service.getGroupSchedule(token, decodeURIComponent(schedule[1])));
    }

    const roster = path.match(/^\/v1\/organizations\/([^/]+)\/roster$/);
    if (roster?.[1] && method === 'GET') {
      return json({ children: await service.listRoster(token, decodeURIComponent(roster[1])) });
    }
    if (roster?.[1] && method === 'POST') {
      const body = await readJson(request);
      const child = await service.addRosterChild(token, {
        organizationId: decodeURIComponent(roster[1]),
        name: requiredString(body, 'name'),
        birthDate: requiredString(body, 'birthDate'),
      });
      return json({ child }, 201);
    }

    const access = path.match(/^\/v1\/organizations\/([^/]+)\/access$/);
    if (method === 'GET' && access?.[1]) {
      return json(await service.organizationAccess(token, decodeURIComponent(access[1])));
    }

    const orgEvents = path.match(/^\/v1\/organizations\/([^/]+)\/events$/);
    if (method === 'GET' && orgEvents?.[1]) {
      return json({ events: await service.listEvents(token, decodeURIComponent(orgEvents[1])) });
    }

    const orgSubgroups = path.match(/^\/v1\/organizations\/([^/]+)\/subgroups$/);
    if (method === 'GET' && orgSubgroups?.[1]) {
      return json({ subgroups: await service.listSubgroups(token, decodeURIComponent(orgSubgroups[1])) });
    }

    const leaderInvites = path.match(/^\/v1\/organizations\/([^/]+)\/leader-invites$/);
    if (method === 'POST' && leaderInvites?.[1]) {
      const invite = await service.generateLeaderInvite(token, decodeURIComponent(leaderInvites[1]));
      return json({ invite }, 201);
    }

    const familyInvites = path.match(/^\/v1\/organizations\/([^/]+)\/children\/([^/]+)\/family-invites$/);
    if (method === 'POST' && familyInvites?.[1] && familyInvites[2]) {
      const invite = await service.generateFamilyInvite(
        token,
        decodeURIComponent(familyInvites[1]),
        decodeURIComponent(familyInvites[2]),
      );
      return json({ invite }, 201);
    }

    const selfLink = path.match(/^\/v1\/organizations\/([^/]+)\/children\/([^/]+)\/link$/);
    if (method === 'POST' && selfLink?.[1] && selfLink[2]) {
      await service.linkOwnAccount(token, decodeURIComponent(selfLink[1]), decodeURIComponent(selfLink[2]));
      return json({ ok: true });
    }

    const eventChecklists = path.match(/^\/v1\/events\/([^/]+)\/checklists$/);
    if (method === 'GET' && eventChecklists?.[1]) {
      return json({ checklists: await service.listChecklists(token, 'event', decodeURIComponent(eventChecklists[1])) });
    }

    const subgroupChecklists = path.match(/^\/v1\/subgroups\/([^/]+)\/checklists$/);
    if (method === 'GET' && subgroupChecklists?.[1]) {
      return json({
        checklists: await service.listChecklists(token, 'subgroup', decodeURIComponent(subgroupChecklists[1])),
      });
    }

    const checklistChildren = path.match(/^\/v1\/checklists\/([^/]+)\/children$/);
    if (method === 'GET' && checklistChildren?.[1]) {
      return json({ progress: await service.listChecklistProgress(token, decodeURIComponent(checklistChildren[1])) });
    }

    if (method === 'POST' && path === '/v1/children') {
      const body = await readJson(request);
      const child = await service.addRosterChild(token, {
        organizationId: requiredString(body, 'organizationId'),
        name: requiredString(body, 'name'),
        birthDate: requiredString(body, 'birthDate'),
      });
      return json({ child }, 201);
    }
    if (method === 'POST' && path === '/v1/events') {
      const body = await readJson(request);
      const kind = requiredString(body, 'kind');
      if (!isEventKind(kind)) throw new DomainError('VALIDATION', 'Unknown event kind');
      const event = await service.scheduleEvent(token, {
        organizationId: requiredString(body, 'organizationId'),
        name: requiredString(body, 'name'),
        kind,
        date: requiredString(body, 'date'),
        start: requiredString(body, 'start'),
        end: requiredString(body, 'end'),
        location: requiredString(body, 'location'),
      });
      return json({ event }, 201);
    }
    if (method === 'POST' && path === '/v1/subgroups') {
      const body = await readJson(request);
      const kind = requiredString(body, 'kind');
      if (!isSubgroupKind(kind)) throw new DomainError('VALIDATION', 'Unknown sub-group kind');
      const subgroup = await service.createSubgroup(token, {
        organizationId: requiredString(body, 'organizationId'),
        name: requiredString(body, 'name'),
        kind,
      });
      return json({ subgroup }, 201);
    }

    const assignment = path.match(/^\/v1\/subgroups\/([^/]+)\/assignments$/);
    if (method === 'POST' && assignment?.[1]) {
      const body = await readJson(request);
      await service.assignParticipant(
        token,
        decodeURIComponent(assignment[1]),
        requiredString(body, 'childId'),
        requiredString(body, 'position'),
      );
      return json({ ok: true }, 201);
    }

    const practice = path.match(/^\/v1\/subgroups\/([^/]+)\/practices$/);
    if (method === 'POST' && practice?.[1]) {
      const body = await readJson(request);
      const created = await service.schedulePractice(token, {
        subgroupId: decodeURIComponent(practice[1]),
        date: requiredString(body, 'date'),
        start: requiredString(body, 'start'),
        end: requiredString(body, 'end'),
        location: requiredString(body, 'location'),
      });
      return json({ practice: created }, 201);
    }

    if (method === 'POST' && path === '/v1/checklists') {
      const body = await readJson(request);
      const ownerType = requiredString(body, 'ownerType');
      if (ownerType !== 'event' && ownerType !== 'subgroup') {
        throw new DomainError('VALIDATION', 'ownerType must be event or subgroup');
      }
      const category = requiredString(body, 'category');
      if (!isChecklistCategory(category)) throw new DomainError('VALIDATION', 'Unknown checklist category');
      const items = requiredStringArray(body, 'items');
      const checklist = await service.addChecklist(token, {
        ownerType,
        ownerId: requiredString(body, 'ownerId'),
        category,
        title: requiredString(body, 'title'),
        items,
      });
      return json({ checklist }, 201);
    }

    const check = path.match(/^\/v1\/checklist-items\/([^/]+)\/checks$/);
    if (method === 'POST' && check?.[1]) {
      const body = await readJson(request);
      const completed = body.completed;
      if (typeof completed !== 'boolean') throw new DomainError('VALIDATION', 'completed must be true or false');
      await service.setChecklistItem(token, decodeURIComponent(check[1]), requiredString(body, 'childId'), completed);
      return json({ ok: true });
    }

    const progress = path.match(/^\/v1\/checklists\/([^/]+)\/progress$/);
    if (method === 'GET' && progress?.[1]) {
      const childId = url.searchParams.get('childId');
      if (!childId) throw new DomainError('VALIDATION', 'childId is required');
      return json(await service.getChecklistProgress(token, decodeURIComponent(progress[1]), childId));
    }

    if (method === 'POST' && path === '/v1/private-sessions') {
      const body = await readJson(request);
      const session = await service.postPrivateSession(token, {
        organizationId: requiredString(body, 'organizationId'),
        date: requiredString(body, 'date'),
        start: requiredString(body, 'start'),
        end: requiredString(body, 'end'),
        roomName: requiredString(body, 'roomName'),
      });
      return json({ session }, 201);
    }

    const booking = path.match(/^\/v1\/private-sessions\/([^/]+)\/bookings$/);
    if (method === 'POST' && booking?.[1]) {
      const body = await readJson(request);
      const session = await service.bookPrivateSession(
        token,
        decodeURIComponent(booking[1]),
        requiredString(body, 'childId'),
        requiredString(body, 'driverName'),
      );
      return json({ session }, 201);
    }

    const sessions = path.match(/^\/v1\/organizations\/([^/]+)\/private-sessions$/);
    if (method === 'GET' && sessions?.[1]) {
      return json({ sessions: await service.listPrivateSessions(token, decodeURIComponent(sessions[1])) });
    }

    return json({ error: { code: 'NOT_FOUND', message: 'Route not found' } }, 404);
  } catch (error) {
    return toErrorResponse(error, method, path);
  }
}

async function health(bindings: RequestBindings): Promise<Response> {
  try {
    if (!bindings.pingDatabase) throw new Error('D1 binding is missing');
    await bindings.pingDatabase();
    return json({ ok: true, service: 'allcrew-api', db: 'connected' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown';
    console.error(JSON.stringify({ service: 'allcrew-api', level: 'error', msg: 'd1_ping_failed', error: message }));
    return json({ ok: false, service: 'allcrew-api', db: 'unavailable' }, 503);
  }
}

function bearer(request: Request): string {
  const header = request.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/.exec(header);
  if (!match?.[1]) throw new DomainError('AUTH_REQUIRED', 'Sign in is required');
  return match[1];
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    throw new DomainError('VALIDATION', 'Request body is too large');
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new DomainError('VALIDATION', 'Request body is too large');
  if (!text) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new DomainError('VALIDATION', 'Expected a JSON object');
    }
    return parsed as Record<string, unknown>;
  } catch (error) {
    if (error instanceof DomainError) throw error;
    throw new DomainError('VALIDATION', 'Expected JSON');
  }
}

function requiredString(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  if (typeof value !== 'string' || value.trim() === '') {
    throw new DomainError('VALIDATION', `${key} is required`);
  }
  return value;
}

function requiredStringArray(body: Record<string, unknown>, key: string): string[] {
  const value = body[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new DomainError('VALIDATION', `${key} must be a list of strings`);
  }
  return value as string[];
}

function requiredRole(body: Record<string, unknown>): Role {
  const role = requiredString(body, 'role');
  if (role !== 'coach' && role !== 'parent') throw new DomainError('VALIDATION', 'role must be coach or parent');
  return role;
}

function toErrorResponse(error: unknown, method: string, path: string): Response {
  if (error instanceof DomainError) {
    const status = statusFor(error.code);
    const level = status >= 500 ? 'error' : 'info';
    const write = level === 'error' ? console.error : console.log;
    write(JSON.stringify({ service: 'allcrew-api', level, msg: 'request_failed', method, path, code: error.code }));
    return json({ error: { code: error.code, message: error.message } }, status);
  }
  const message = error instanceof Error ? error.message : 'unknown';
  console.error(JSON.stringify({ service: 'allcrew-api', level: 'error', msg: 'unhandled', method, path, error: message }));
  return json({ error: { code: 'INTERNAL', message: 'Something went wrong' } }, 500);
}

function statusFor(code: string): number {
  switch (code) {
    case 'INVALID_CREDENTIALS':
    case 'AUTH_REQUIRED':
    case 'SESSION_REVOKED':
      return 401;
    case 'INVITE_NOT_FOUND':
    case 'NOT_FOUND':
      return 404;
    case 'FORBIDDEN':
    case 'NOT_A_MEMBER':
    case 'NOT_A_PARENT':
    case 'NOT_A_COACH':
    case 'ROSTER_LEADERS_ONLY':
    case 'CHILD_ADULT_LIMIT':
    case 'FREE_TIER_ORGANIZATION_LIMIT':
    case 'FREE_TIER_CHILD_LIMIT':
    case 'FREE_TIER_PRIVATE_SESSIONS':
    case 'FREE_TIER_FAMILY_TIMELINE':
    case 'SANDBOX_CHILD_LIMIT':
    case 'SANDBOX_COACH_LIMIT':
    case 'SANDBOX_ORGANIZATION_LIMIT':
    case 'NO_OPEN_COACH_SEAT':
      return 403;
    case 'INVITE_REDEEMED':
      return 409;
    case 'COACH_CONFLICT':
    case 'ROOM_CONFLICT':
    case 'CHILD_CONFLICT':
    case 'SLOT_NOT_OPEN':
    case 'EMAIL_TAKEN':
      return 409;
    default:
      return 400;
  }
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) headers.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
