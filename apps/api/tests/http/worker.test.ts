import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INVITE_CODE_PATTERN } from '../../src/domain/deps.ts';
import worker from '../../src/index.ts';
import { openDatabase, UnavailableD1 } from './sqlite-d1.ts';

interface ApiResult {
  status: number;
  headers: Headers;
  json: unknown;
}

function asRecord(value: unknown, label = 'body'): Record<string, unknown> {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), `${label} should be an object`);
  return value as Record<string, unknown>;
}

function assertCors(headers: Headers): void {
  assert.equal(headers.get('access-control-allow-origin'), '*');
  const methods = headers.get('access-control-allow-methods') ?? '';
  assert.match(methods, /\bGET\b/);
  assert.match(methods, /\bPOST\b/);
  assert.match(methods, /\bOPTIONS\b/);
  const allowHeaders = headers.get('access-control-allow-headers') ?? '';
  assert.match(allowHeaders, /Authorization/);
  assert.match(allowHeaders, /Content-Type/);
}

function assertError(result: ApiResult, status: number, code: string): void {
  assert.equal(result.status, status);
  const error = asRecord(asRecord(result.json).error, 'error');
  assert.equal(error.code, code);
  assert.equal(typeof error.message, 'string');
  assert.ok(String(error.message).length > 0);
  assert.deepEqual(Object.keys(error).sort(), ['code', 'message']);
  assert.match(result.headers.get('content-type') ?? '', /application\/json/);
  assertCors(result.headers);
}

async function call(
  env: Env,
  method: string,
  path: string,
  body?: unknown,
  token?: string,
  headers?: Record<string, string>,
): Promise<ApiResult> {
  const requestHeaders = new Headers(headers);
  if (body !== undefined && !requestHeaders.has('content-type')) {
    requestHeaders.set('content-type', 'application/json');
  }
  if (token) requestHeaders.set('authorization', `Bearer ${token}`);
  const response = await worker.fetch(
    new Request(`https://api.allcrewapp.com${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    }),
    env,
  );
  const text = await response.text();
  return {
    status: response.status,
    headers: response.headers,
    json: text ? (JSON.parse(text) as unknown) : null,
  };
}

async function rosterChild(
  env: Env,
  token: string,
  organizationId: string,
  name: string,
  birthDate: string,
): Promise<Record<string, unknown>> {
  const created = await call(env, 'POST', `/v1/organizations/${organizationId}/roster`, { name, birthDate }, token);
  assert.equal(created.status, 201, JSON.stringify(created.json));
  return asRecord(asRecord(created.json).child);
}

async function redeemFamily(env: Env, coachToken: string, parentToken: string, organizationId: string, childId: string): Promise<string> {
  const invite = await call(
    env,
    'POST',
    `/v1/organizations/${organizationId}/children/${childId}/family-invites`,
    {},
    coachToken,
  );
  assert.equal(invite.status, 201, JSON.stringify(invite.json));
  const code = String(asRecord(asRecord(invite.json).invite).code);
  assert.match(code, INVITE_CODE_PATTERN);
  const redeemed = await call(env, 'POST', '/v1/invites/redeem', { code }, parentToken);
  assert.equal(redeemed.status, 200, JSON.stringify(redeemed.json));
  return code;
}

async function account(env: Env, name: string, email: string, role: 'coach' | 'parent'): Promise<{ id: string; token: string }> {
  const password = 'correct-horse';
  const created = await call(env, 'POST', '/v1/signup', { name, email, password, role });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const logged = await call(env, 'POST', '/v1/login', { email, password });
  assert.equal(logged.status, 200, JSON.stringify(logged.json));
  return {
    id: String(asRecord(asRecord(created.json).user).id),
    token: String(asRecord(logged.json).token),
  };
}

test('GET /health runs SELECT 1 on env.DB and reports the database is connected', async () => {
  const db = openDatabase();
  try {
    const result = await call({ DB: db }, 'GET', '/health');
    assert.equal(result.status, 200);
    assert.deepEqual(result.json, { ok: true, service: 'allcrew-api', db: 'connected' });
    assert.match(result.headers.get('content-type') ?? '', /application\/json/);
    assertCors(result.headers);
    assert.ok(db.queries.some((sql) => sql.includes('SELECT 1')));
  } finally {
    db.close();
  }
});

test('GET /health returns a JSON unavailable body when D1 cannot be reached', async () => {
  const result = await call({ DB: new UnavailableD1() }, 'GET', '/health');
  assert.equal(result.status, 503);
  assert.deepEqual(result.json, { ok: false, service: 'allcrew-api', db: 'unavailable' });
  assert.match(result.headers.get('content-type') ?? '', /application\/json/);
  assertCors(result.headers);
  assert.equal(JSON.stringify(result.json).includes('d1 unavailable'), false);
});

test('OPTIONS preflight allows mobile and web clients', async () => {
  const db = openDatabase();
  try {
    const result = await call({ DB: db }, 'OPTIONS', '/v1/login');
    assert.equal(result.status, 204);
    assert.equal(result.json, null);
    assertCors(result.headers);
    assert.equal(db.queries.length, 0);
  } finally {
    db.close();
  }
});

test('unknown routes and invalid JSON return CORS JSON errors', async () => {
  const db = openDatabase();
  try {
    const env = { DB: db };
    assertError(await call(env, 'POST', '/v1/login', '{'), 400, 'VALIDATION');
    assertError(await call(env, 'GET', '/v1/entitlements'), 401, 'AUTH_REQUIRED');
    const coach = await account(env, 'Avery Coach', 'avery@example.com', 'coach');
    assertError(await call(env, 'GET', '/v1/does-not-exist', undefined, coach.token), 404, 'NOT_FOUND');
    assertError(
      await call(env, 'POST', '/v1/login', { email: 'avery@example.com', password: 'wrong-password' }),
      401,
      'INVALID_CREDENTIALS',
    );
  } finally {
    db.close();
  }
});

test('signup and login persist the account through the D1 binding', async () => {
  const db = openDatabase();
  try {
    const env = { DB: db };
    const coach = await account(env, 'Avery Coach', 'avery@example.com', 'coach');
    const rows = db.rows('SELECT id, email, role FROM users');
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.email, 'avery@example.com');
    assert.equal(rows[0]?.role, 'coach');
    assert.equal(rows[0]?.id, coach.id);
    const sessions = db.rows('SELECT user_id FROM auth_sessions');
    assert.equal(sessions.length, 1);
    assert.equal(sessions[0]?.user_id, coach.id);
  } finally {
    db.close();
  }
});

test('organizations use a 6-character invite code and parents redeem a family code', async () => {
  const db = openDatabase();
  try {
    const env = { DB: db };
    const coach = await account(env, 'Avery Coach', 'avery@example.com', 'coach');
    const parent = await account(env, 'Jordan Parent', 'jordan@example.com', 'parent');
    const created = await call(
      env,
      'POST',
      '/v1/organizations',
      { name: 'Riverside Soccer', type: 'sports_team' },
      coach.token,
    );
    assert.equal(created.status, 201);
    const organization = asRecord(asRecord(created.json).organization);
    assert.match(String(organization.inviteCode), INVITE_CODE_PATTERN);
    const organizationId = String(organization.id);
    const child = await rosterChild(env, coach.token, organizationId, 'Sam', '2016-04-02');
    const code = await redeemFamily(env, coach.token, parent.token, organizationId, String(child.id));
    assertError(await call(env, 'POST', '/v1/invites/redeem', { code }, parent.token), 409, 'INVITE_REDEEMED');
    assertError(await call(env, 'POST', '/v1/organizations/join', { inviteCode: 'ZZZZZZ' }, parent.token), 404, 'INVITE_NOT_FOUND');
    const mine = await call(env, 'GET', '/v1/organizations', undefined, parent.token);
    assert.equal(mine.status, 200);
    const organizations = asRecord(mine.json).organizations as { name: string; roles: string[] }[];
    assert.equal(organizations.some((item) => item.name === 'Riverside Soccer' && item.roles.includes('parent')), true);
    const linked = await call(env, 'GET', '/v1/children', undefined, parent.token);
    assert.equal((asRecord(linked.json).children as { name: string }[]).some((item) => item.name === 'Sam'), true);
    const roster = await call(env, 'GET', `/v1/organizations/${organizationId}/roster`, undefined, coach.token);
    assert.equal((asRecord(roster.json).children as { name: string }[]).some((item) => item.name === 'Sam'), true);
  } finally {
    db.close();
  }
});

test('children, events, sub-groups, practices, and checklists are stored in D1', async () => {
  const db = openDatabase();
  try {
    const env = { DB: db };
    const coach = await account(env, 'Avery Coach', 'avery@example.com', 'coach');
    const parent = await account(env, 'Jordan Parent', 'jordan@example.com', 'parent');
    const created = await call(
      env,
      'POST',
      '/v1/organizations',
      { name: 'Riverside Soccer', type: 'sports_team' },
      coach.token,
    );
    const organization = asRecord(asRecord(created.json).organization);
    const organizationId = String(organization.id);
    const child = await rosterChild(env, coach.token, organizationId, 'Sam', '2016-04-02');
    const childId = String(child.id);
    await redeemFamily(env, coach.token, parent.token, organizationId, childId);

    const event = await call(
      env,
      'POST',
      '/v1/events',
      {
        organizationId,
        name: 'City Cup',
        kind: 'tournament',
        date: '2026-06-01',
        start: '09:00',
        end: '12:00',
        location: 'Field 1',
      },
      coach.token,
    );
    assert.equal(event.status, 201);

    const subgroup = await call(
      env,
      'POST',
      '/v1/subgroups',
      { organizationId, name: 'Wolves', kind: 'patrol' },
      coach.token,
    );
    assert.equal(subgroup.status, 201);
    const subgroupId = String(asRecord(asRecord(subgroup.json).subgroup).id);
    const assignment = await call(
      env,
      'POST',
      `/v1/subgroups/${subgroupId}/assignments`,
      { childId, position: 'goalkeeper' },
      coach.token,
    );
    assert.equal(assignment.status, 201);
    const practice = await call(
      env,
      'POST',
      `/v1/subgroups/${subgroupId}/practices`,
      { date: '2026-06-03', start: '16:00', end: '17:00', location: 'Field 2' },
      coach.token,
    );
    assert.equal(practice.status, 201);

    const schedule = await call(env, 'GET', `/v1/organizations/${organizationId}/schedule`, undefined, parent.token);
    assert.equal(schedule.status, 200);
    const scheduleBody = asRecord(schedule.json);
    const events = scheduleBody.events as { name: string }[];
    const practices = scheduleBody.practices as { location: string }[];
    assert.equal(events.some((item) => item.name === 'City Cup'), true);
    assert.equal(practices.some((item) => item.location === 'Field 2'), true);

    const checklist = await call(
      env,
      'POST',
      '/v1/checklists',
      { ownerType: 'event', ownerId: asRecord(asRecord(event.json).event).id, category: 'gear', title: 'Match kit', items: ['Cleats', 'Shin guards'] },
      coach.token,
    );
    assert.equal(checklist.status, 201);
    const checklistBody = asRecord(asRecord(checklist.json).checklist);
    const items = checklistBody.items as { id: string; label: string }[];
    const cleats = items.find((item) => item.label === 'Cleats');
    assert.ok(cleats);
    const checked = await call(
      env,
      'POST',
      `/v1/checklist-items/${cleats.id}/checks`,
      { childId, completed: true },
      parent.token,
    );
    assert.equal(checked.status, 200);
    const progress = await call(
      env,
      'GET',
      `/v1/checklists/${String(checklistBody.id)}/progress?childId=${childId}`,
      undefined,
      parent.token,
    );
    assert.equal(progress.status, 200);
    assert.equal(asRecord(progress.json).completed, 1);
    assert.equal(asRecord(progress.json).total, 2);
  } finally {
    db.close();
  }
});

test('private sessions enforce coach, room, and child conflicts and warn on driver overlap', async () => {
  const db = openDatabase();
  try {
    const env = { DB: db };
    const coach = await account(env, 'Avery Coach', 'avery@example.com', 'coach');
    const otherCoach = await account(env, 'Blake Coach', 'blake@example.com', 'coach');
    const parent = await account(env, 'Jordan Parent', 'jordan@example.com', 'parent');
    const created = await call(
      env,
      'POST',
      '/v1/organizations',
      { name: 'Riverside Soccer', type: 'sports_team' },
      coach.token,
    );
    const organization = asRecord(asRecord(created.json).organization);
    const organizationId = String(organization.id);
    assert.equal(
      (await call(env, 'POST', `/v1/organizations/${organizationId}/leaders`, { userId: otherCoach.id }, coach.token)).status,
      201,
    );
    const sam = await rosterChild(env, coach.token, organizationId, 'Sam', '2016-04-02');
    await redeemFamily(env, coach.token, parent.token, organizationId, String(sam.id));
    assert.equal((await call(env, 'POST', '/v1/entitlements/trial', undefined, parent.token)).status, 200);
    const riley = await rosterChild(env, coach.token, organizationId, 'Riley', '2018-01-15');
    await redeemFamily(env, coach.token, parent.token, organizationId, String(riley.id));

    const lab = await call(
      env,
      'POST',
      '/v1/private-sessions',
      { organizationId, date: '2026-05-04', start: '15:00', end: '15:45', roomName: 'Lab' },
      coach.token,
    );
    assert.equal(lab.status, 201);
    const labId = String(asRecord(asRecord(lab.json).session).id);
    assertError(
      await call(
        env,
        'POST',
        '/v1/private-sessions',
        { organizationId, date: '2026-05-04', start: '15:15', end: '15:30', roomName: 'Studio' },
        coach.token,
      ),
      409,
      'COACH_CONFLICT',
    );
    assertError(
      await call(
        env,
        'POST',
        '/v1/private-sessions',
        { organizationId, date: '2026-05-04', start: '15:00', end: '15:45', roomName: 'Lab' },
        otherCoach.token,
      ),
      409,
      'ROOM_CONFLICT',
    );
    const studio = await call(
      env,
      'POST',
      '/v1/private-sessions',
      { organizationId, date: '2026-05-04', start: '15:00', end: '15:45', roomName: 'Studio' },
      otherCoach.token,
    );
    assert.equal(studio.status, 201);
    const studioId = String(asRecord(asRecord(studio.json).session).id);
    const adjacent = await call(
      env,
      'POST',
      '/v1/private-sessions',
      { organizationId, date: '2026-05-04', start: '15:45', end: '16:30', roomName: 'Lab' },
      coach.token,
    );
    assert.equal(adjacent.status, 201);

    const first = await call(
      env,
      'POST',
      `/v1/private-sessions/${labId}/bookings`,
      { childId: sam.id, driverName: 'Jordan Parent' },
      parent.token,
    );
    assert.equal(first.status, 201);
    assert.equal(asRecord(asRecord(asRecord(first.json).session).booking).driverOverlap, false);
    assertError(
      await call(
        env,
        'POST',
        `/v1/private-sessions/${studioId}/bookings`,
        { childId: sam.id, driverName: 'Jordan Parent' },
        parent.token,
      ),
      409,
      'CHILD_CONFLICT',
    );
    const second = await call(
      env,
      'POST',
      `/v1/private-sessions/${studioId}/bookings`,
      { childId: riley.id, driverName: 'Jordan Parent' },
      parent.token,
    );
    assert.equal(second.status, 201);
    assert.equal(asRecord(asRecord(asRecord(second.json).session).booking).driverOverlap, true);
    const listed = await call(env, 'GET', `/v1/organizations/${organizationId}/private-sessions`, undefined, coach.token);
    assert.equal(listed.status, 200);
    const sessions = asRecord(listed.json).sessions as { id: string; booking: { driverOverlap: boolean } | null }[];
    const booked = sessions.filter((session) => session.id === labId || session.id === studioId);
    assert.equal(booked.length, 2);
    assert.equal(booked.every((session) => session.booking?.driverOverlap === true), true);
  } finally {
    db.close();
  }
});

test('the family timeline stays behind Pro until a RevenueCat purchase', async () => {
  const db = openDatabase();
  try {
    const env = { DB: db };
    const coach = await account(env, 'Avery Coach', 'avery@example.com', 'coach');
    const parent = await account(env, 'Jordan Parent', 'jordan@example.com', 'parent');
    const created = await call(
      env,
      'POST',
      '/v1/organizations',
      { name: 'Riverside Soccer', type: 'sports_team' },
      coach.token,
    );
    const organization = asRecord(asRecord(created.json).organization);
    const organizationId = String(organization.id);
    const child = await rosterChild(env, coach.token, organizationId, 'Sam', '2016-04-02');
    await redeemFamily(env, coach.token, parent.token, organizationId, String(child.id));
    await call(
      env,
      'POST',
      '/v1/events',
      {
        organizationId: organization.id,
        name: 'City Cup',
        kind: 'tournament',
        date: '2026-06-01',
        start: '09:00',
        end: '12:00',
        location: 'Field 1',
      },
      coach.token,
    );
    assertError(await call(env, 'GET', '/v1/family/timeline', undefined, parent.token), 403, 'FREE_TIER_FAMILY_TIMELINE');

    const purchased = await call(env, 'POST', '/v1/webhooks/revenuecat', {
      api_version: '1.0',
      event: {
        type: 'INITIAL_PURCHASE',
        app_user_id: parent.id,
        entitlement_ids: ['pro'],
        expiration_at_ms: Date.now() + 30 * 24 * 60 * 60 * 1000,
      },
    });
    assert.equal(purchased.status, 200);
    assert.deepEqual(purchased.json, { ok: true, applied: true });
    const timeline = await call(env, 'GET', '/v1/family/timeline', undefined, parent.token);
    assert.equal(timeline.status, 200);
    const entries = asRecord(timeline.json).entries as { title: string; childName: string }[];
    assert.equal(entries.some((entry) => entry.title === 'City Cup' && entry.childName === 'Sam'), true);

    const expired = await call(env, 'POST', '/v1/webhooks/revenuecat', {
      event: { type: 'EXPIRATION', app_user_id: parent.id, entitlement_ids: ['pro'], expiration_at_ms: Date.now() - 1000 },
    });
    assert.equal(expired.status, 200);
    assert.equal(asRecord(expired.json).applied, true);
    assertError(await call(env, 'GET', '/v1/family/timeline', undefined, parent.token), 403, 'FREE_TIER_FAMILY_TIMELINE');
  } finally {
    db.close();
  }
});

test('RevenueCat webhook checks REVENUECAT_WEBHOOK_AUTH only when it is configured', async () => {
  const db = openDatabase();
  try {
    const openEnv = { DB: db };
    const parent = await account(openEnv, 'Jordan Parent', 'jordan@example.com', 'parent');
    const event = {
      event: {
        type: 'INITIAL_PURCHASE',
        app_user_id: parent.id,
        entitlement_ids: ['pro'],
        expiration_at_ms: Date.now() + 7 * 24 * 60 * 60 * 1000,
      },
    };
    const locked = { DB: db, REVENUECAT_WEBHOOK_AUTH: 'hook-secret' };
    assertError(await call(locked, 'POST', '/v1/webhooks/revenuecat', event), 401, 'AUTH_REQUIRED');
    assertError(
      await call(locked, 'POST', '/v1/webhooks/revenuecat', event, undefined, { authorization: 'Bearer wrong-secret' }),
      401,
      'AUTH_REQUIRED',
    );
    const accepted = await call(locked, 'POST', '/v1/webhooks/revenuecat', event, undefined, {
      authorization: 'Bearer hook-secret',
    });
    assert.equal(accepted.status, 200);
    assert.equal(asRecord(accepted.json).applied, true);
    const entitlements = await call(locked, 'GET', '/v1/entitlements', undefined, parent.token);
    assert.deepEqual(entitlements.json, { entitlementId: 'pro', active: true });

    const raw = await call(
      locked,
      'POST',
      '/v1/webhooks/revenuecat',
      { event: { type: 'TEST' } },
      undefined,
      { authorization: 'hook-secret' },
    );
    assert.equal(raw.status, 200);
    assert.deepEqual(raw.json, { ok: true, applied: false });

    const ignored = await call(openEnv, 'POST', '/v1/webhooks/revenuecat', {
      event: { type: 'INITIAL_PURCHASE', app_user_id: parent.id, entitlement_ids: ['coins'] },
    });
    assert.equal(ignored.status, 200);
    assert.deepEqual(ignored.json, { ok: true, applied: false });
  } finally {
    db.close();
  }
});

test('a third device revokes the least recently refreshed session', async () => {
  const db = openDatabase();
  try {
    const env = { DB: db };
    await call(env, 'POST', '/v1/signup', {
      name: 'Avery Coach',
      email: 'avery@example.com',
      password: 'correct-horse',
      role: 'coach',
    });
    const credentials = { email: 'avery@example.com', password: 'correct-horse' };
    const first = await call(env, 'POST', '/v1/login', { ...credentials, deviceId: 'phone-1' });
    const second = await call(env, 'POST', '/v1/login', { ...credentials, deviceId: 'phone-2' });
    const refreshed = await call(env, 'POST', '/v1/login', { ...credentials, deviceId: 'phone-1' });
    const third = await call(env, 'POST', '/v1/login', { ...credentials, deviceId: 'tablet' });
    assert.equal(first.status, 200);
    assert.equal(third.status, 200);
    const devices = await call(env, 'GET', '/v1/devices', undefined, String(asRecord(third.json).token));
    const ids = (asRecord(devices.json).devices as { deviceId: string }[]).map((device) => device.deviceId);
    assert.deepEqual(ids.sort(), ['phone-1', 'tablet']);
    assertError(
      await call(env, 'GET', '/v1/organizations', undefined, String(asRecord(second.json).token)),
      401,
      'SESSION_REVOKED',
    );
    assert.equal(
      (await call(env, 'GET', '/v1/organizations', undefined, String(asRecord(refreshed.json).token))).status,
      200,
    );
  } finally {
    db.close();
  }
});
