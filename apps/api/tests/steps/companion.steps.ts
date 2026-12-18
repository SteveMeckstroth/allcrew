import assert from 'node:assert/strict';
import { DataTable, Given, Then, When } from '@cucumber/cucumber';
import { handleRequest } from '../../src/http.ts';
import { pkceChallenge } from '../../src/domain/pkce.ts';
import { DomainError } from '../../src/domain/errors.ts';
import type { TimelineEntry } from '../../src/domain/types.ts';
import { CHECKLIST_LABELS, EVENT_LABELS, fromLabel } from '../support/labels.ts';
import { joinWithChildren } from '../support/people.ts';
import type { AllCrewWorld, ChildState, McpToolListing } from '../support/world.ts';

Given(
  '{string} is a parent member of {string} with child {string}',
  async function (this: AllCrewWorld, parentName: string, orgName: string, childName: string) {
    await this.succeed(() => joinWithChildren(this, parentName, orgName, [childName]));
  },
);

When('{string} connects the {string} AI companion', async function (this: AllCrewWorld, name: string, clientName: string) {
  await this.succeed(async () => {
    const connection = await this.service.connectCompanion(this.actor(name).token, clientName);
    this.companions.set(this.companionKey(name, clientName), connection.accessToken);
  });
});

When(
  '{string} attempts to connect the {string} AI companion',
  async function (this: AllCrewWorld, name: string, clientName: string) {
    await this.attempt(async () => {
      await this.service.connectCompanion(this.actor(name).token, clientName);
    });
  },
);

When('{string} revokes the {string} AI companion', async function (this: AllCrewWorld, name: string, clientName: string) {
  await this.succeed(() => this.service.revokeCompanion(this.actor(name).token, this.companionToken(name, clientName)));
});

When('an AI companion attempts to list open private sessions without a token', async function (this: AllCrewWorld) {
  await this.attempt(async () => {
    await this.service.listCompanionOpenSlots(null);
  });
});

When('an AI companion attempts to list open private sessions with token {string}', async function (this: AllCrewWorld, token: string) {
  await this.attempt(async () => {
    await this.service.listCompanionOpenSlots(token);
  });
});

When(
  'the {string} companion for {string} lists open private sessions',
  async function (this: AllCrewWorld, clientName: string, name: string) {
    await this.succeed(async () => {
      this.openSlots = (await this.service.listCompanionOpenSlots(this.companionToken(name, clientName))).map(slotRow);
    });
  },
);

When(
  'the {string} companion for {string} attempts to list open private sessions',
  async function (this: AllCrewWorld, clientName: string, name: string) {
    await this.attempt(async () => {
      await this.service.listCompanionOpenSlots(this.companionToken(name, clientName));
    });
  },
);

When(
  'the {string} companion for {string} reads the family timeline from {string} to {string}',
  async function (this: AllCrewWorld, clientName: string, name: string, fromDate: string, toDate: string) {
    await this.succeed(async () => {
      this.companionTimeline = await this.service.readCompanionTimeline(
        this.companionToken(name, clientName),
        fromDate,
        toDate,
      );
    });
  },
);

When(
  'the {string} companion for {string} attempts to read the family timeline from {string} to {string}',
  async function (this: AllCrewWorld, clientName: string, name: string, fromDate: string, toDate: string) {
    await this.attempt(async () => {
      this.companionTimeline = await this.service.readCompanionTimeline(
        this.companionToken(name, clientName),
        fromDate,
        toDate,
      );
    });
  },
);

When(
  'the {string} companion for {string} checks schedule conflicts from {string} to {string}',
  async function (this: AllCrewWorld, clientName: string, name: string, fromDate: string, toDate: string) {
    await this.succeed(async () => {
      this.companionConflicts = await this.service.readCompanionConflicts(
        this.companionToken(name, clientName),
        fromDate,
        toDate,
      );
    });
  },
);

When(
  'the {string} companion for {string} reads the schedule for {string}',
  async function (this: AllCrewWorld, clientName: string, name: string, orgName: string) {
    await this.succeed(async () => {
      this.schedule = await this.service.readCompanionSchedule(this.companionToken(name, clientName), this.org(orgName).id);
    });
  },
);

When(
  'the {string} companion for {string} attempts to read the schedule for {string}',
  async function (this: AllCrewWorld, clientName: string, name: string, orgName: string) {
    await this.attempt(async () => {
      await this.service.readCompanionSchedule(this.companionToken(name, clientName), this.org(orgName).id);
    });
  },
);

When(
  'the {string} companion for {string} reads checklist {string} for {string}',
  async function (this: AllCrewWorld, clientName: string, name: string, title: string, childName: string) {
    await this.succeed(async () => {
      const child = childByName(this, childName);
      this.companionChecklist = await this.service.readCompanionChecklist(
        this.companionToken(name, clientName),
        this.checklist(title).id,
        child.id,
      );
    });
  },
);

When(
  'the {string} companion for {string} attempts to read checklist {string} for {string}',
  async function (this: AllCrewWorld, clientName: string, name: string, title: string, childName: string) {
    await this.attempt(async () => {
      const child = childByName(this, childName);
      await this.service.readCompanionChecklist(this.companionToken(name, clientName), this.checklist(title).id, child.id);
    });
  },
);

When(
  'the {string} companion for {string} marks {string} packed for {string} on checklist {string}',
  async function (this: AllCrewWorld, clientName: string, name: string, itemLabel: string, childName: string, title: string) {
    await this.succeed(() => packItem(this, clientName, name, itemLabel, childName, title));
  },
);

When(
  'the {string} companion for {string} attempts to mark {string} packed for {string} on checklist {string}',
  async function (this: AllCrewWorld, clientName: string, name: string, itemLabel: string, childName: string, title: string) {
    await this.attempt(() => packItem(this, clientName, name, itemLabel, childName, title));
  },
);

When(
  'the {string} companion for {string} books the {string} to {string} session in {string} for {string} with driver {string}',
  async function (
    this: AllCrewWorld,
    clientName: string,
    name: string,
    start: string,
    end: string,
    roomName: string,
    childName: string,
    driverName: string,
  ) {
    await this.succeed(() => bookCompanion(this, clientName, name, start, end, roomName, childName, driverName));
  },
);

When(
  'the {string} companion for {string} attempts to book the {string} to {string} session in {string} for {string} with driver {string}',
  async function (
    this: AllCrewWorld,
    clientName: string,
    name: string,
    start: string,
    end: string,
    roomName: string,
    childName: string,
    driverName: string,
  ) {
    await this.attempt(() => bookCompanion(this, clientName, name, start, end, roomName, childName, driverName));
  },
);

Then('the AI companion MCP server is {string}', function (this: AllCrewWorld, resource: string) {
  assert.equal(this.service.mcpDescription().resource, resource);
});

Then('AI companions authenticate with {string}', function (this: AllCrewWorld, protocol: string) {
  assert.equal(this.service.mcpDescription().protocol, protocol);
});

Then('the {string} companion acts as {string}', async function (this: AllCrewWorld, clientName: string, name: string) {
  const identity = await this.service.companionIdentity(this.companionToken(name, clientName));
  assert.equal(identity.userId, this.actor(name).userId);
  assert.equal(identity.name, name);
  assert.equal(identity.clientName, clientName);
  assert.equal(identity.resource, 'https://mcp.allcrewapp.com');
  assert.equal(identity.protocol, 'OAuth 2.1');
});

Then('the companion timeline is:', function (this: AllCrewWorld, table: DataTable) {
  const actual = this.requireCompanionTimeline().map(timelineRow);
  const expected = table.hashes().map((row) => ({
    child: (row.child ?? '').trim(),
    title: (row.title ?? '').trim(),
    kind: (row.kind ?? '').trim(),
    date: (row.date ?? '').trim(),
    start: (row.start ?? '').trim(),
    end: (row.end ?? '').trim(),
    driver: (row.driver ?? '').trim(),
  }));
  assert.deepEqual(actual, expected);
});

Then('the companion timeline does not include {string}', function (this: AllCrewWorld, childName: string) {
  const names = this.requireCompanionTimeline().map((entry) => entry.childName);
  assert.equal(names.includes(childName), false);
});

Then('the companion timeline includes {string}', function (this: AllCrewWorld, childName: string) {
  const names = this.requireCompanionTimeline().map((entry) => entry.childName);
  assert.ok(names.includes(childName));
});

Then('the companion schedule includes the {string} {string}', function (this: AllCrewWorld, kindLabel: string, eventName: string) {
  const schedule = this.requireSchedule();
  const event = schedule.events.find((candidate) => candidate.name === eventName);
  assert.ok(event, `${eventName} is not on the companion schedule`);
  assert.equal(event.kind, fromLabel(EVENT_LABELS, kindLabel, 'event kind'));
});

Then(
  'the open private sessions include {string} from {string} to {string} in {string} with {string}',
  function (this: AllCrewWorld, date: string, start: string, end: string, roomName: string, coachName: string) {
    const match = this.requireOpenSlots().find(
      (slot) => slot.date === date && slot.start === start && slot.end === end && slot.roomName === roomName && slot.coachName === coachName,
    );
    assert.ok(match, `No open session ${date} ${start}-${end} in ${roomName} with ${coachName}`);
  },
);

Then(
  'the open private sessions do not include {string} from {string} to {string} in {string}',
  function (this: AllCrewWorld, date: string, start: string, end: string, roomName: string) {
    const match = this.requireOpenSlots().find(
      (slot) => slot.date === date && slot.start === start && slot.end === end && slot.roomName === roomName,
    );
    assert.equal(match, undefined);
  },
);

Then(
  'the companion reports a child conflict between {string} {string} and {string} {string}',
  function (this: AllCrewWorld, childA: string, titleA: string, childB: string, titleB: string) {
    const conflicts = this.requireCompanionConflicts();
    const left = conflicts.find((entry) => entry.childName === childA && entry.title === titleA);
    const right = conflicts.find((entry) => entry.childName === childB && entry.title === titleB);
    assert.ok(left, `No conflict entry ${titleA} for ${childA}`);
    assert.ok(right, `No conflict entry ${titleB} for ${childB}`);
    assert.equal(left.childConflict, true);
    assert.equal(right.childConflict, true);
  },
);

Then('the companion reports a driver overlap for {string}', function (this: AllCrewWorld, driverName: string) {
  const overlaps = this.requireCompanionConflicts().filter((entry) => entry.driverConflict && entry.driverName === driverName);
  assert.ok(overlaps.length >= 2, `Expected overlapping driver sessions for ${driverName}`);
});

Then('the companion does not report a child conflict for {string}', function (this: AllCrewWorld, childName: string) {
  const conflicts = this.requireCompanionConflicts().filter((entry) => entry.childName === childName && entry.childConflict);
  assert.equal(conflicts.length, 0);
});

Then('the companion checklist is a {string} checklist', function (this: AllCrewWorld, categoryLabel: string) {
  assert.ok(this.companionChecklist, 'The companion checklist has not been read');
  assert.equal(this.companionChecklist.category, fromLabel(CHECKLIST_LABELS, categoryLabel, 'checklist category'));
});

Then('{string} is packed on the companion checklist', function (this: AllCrewWorld, label: string) {
  assert.equal(checklistItem(this, label).packed, true);
});

Then('{string} is not packed on the companion checklist', function (this: AllCrewWorld, label: string) {
  assert.equal(checklistItem(this, label).packed, false);
});

When('the current time is {string}', function (this: AllCrewWorld, value: string) {
  this.setTime(value);
});

When('a companion reads the OAuth protected resource metadata', async function (this: AllCrewWorld) {
  await dispatch(this, new Request('https://mcp.allcrewapp.com/.well-known/oauth-protected-resource'));
});

When('a companion reads the OAuth authorization server metadata', async function (this: AllCrewWorld) {
  await dispatch(this, new Request('https://mcp.allcrewapp.com/.well-known/oauth-authorization-server'));
});

When('a companion opens the MCP endpoint', async function (this: AllCrewWorld) {
  await dispatch(this, mcpRequest('initialize', {}));
});

When('a companion posts to the MCP endpoint without asking for Streamable HTTP', async function (this: AllCrewWorld) {
  await dispatch(
    this,
    new Request('https://mcp.allcrewapp.com/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
    }),
  );
});

When(
  'the {string} marketplace client registers with redirect {string}',
  async function (this: AllCrewWorld, clientName: string, redirectUri: string) {
    await dispatch(
      this,
      new Request('https://mcp.allcrewapp.com/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          client_name: clientName,
          redirect_uris: [redirectUri],
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none',
        }),
      }),
    );
    const body = objectBody(this);
    const clientId = requiredString(body, 'client_id');
    this.marketplace.set(clientName, {
      clientId,
      redirectUri,
      userName: null,
      verifier: '',
      code: null,
      refreshToken: null,
    });
  },
);

When(
  'the {string} client connects {string} with PKCE',
  async function (this: AllCrewWorld, clientName: string, userName: string) {
    await authorizeWithPkce(this, clientName, userName);
    await exchangeCode(this, clientName, this.marketplaceClient(clientName).verifier);
  },
);

When(
  'the {string} client attempts to authorize {string} without PKCE',
  async function (this: AllCrewWorld, clientName: string, userName: string) {
    const client = this.marketplaceClient(clientName);
    const url = authorizeUrl(client.clientId, client.redirectUri, null);
    await dispatch(this, new Request(url, { headers: { authorization: `Bearer ${this.actor(userName).token}` } }));
  },
);

When(
  'the {string} client requests authorization for {string} using PKCE',
  async function (this: AllCrewWorld, clientName: string, userName: string) {
    await authorizeWithPkce(this, clientName, userName);
  },
);

When(
  'the {string} client attempts to exchange the authorization code with the wrong PKCE verifier',
  async function (this: AllCrewWorld, clientName: string) {
    await exchangeCode(this, clientName, newVerifier());
  },
);

When('the {string} client attempts to exchange the same authorization code again', async function (this: AllCrewWorld, clientName: string) {
  await exchangeCode(this, clientName, this.marketplaceClient(clientName).verifier);
});

When('the {string} client refreshes its access token', async function (this: AllCrewWorld, clientName: string) {
  const client = this.marketplaceClient(clientName);
  if (!client.userName || !client.refreshToken) throw new Error(`No refresh token for ${clientName}`);
  this.previousAccessToken = this.companionToken(client.userName, clientName);
  await tokenRequest(this, {
    grant_type: 'refresh_token',
    refresh_token: client.refreshToken,
    client_id: client.clientId,
  });
  rememberToken(this, clientName);
});

When('an AI companion calls {string} on the MCP endpoint without a token', async function (this: AllCrewWorld, toolName: string) {
  await dispatch(this, mcpRequest('tools/call', { name: toolName, arguments: {} }));
});

When(
  'an AI companion calls {string} on the MCP endpoint with token {string}',
  async function (this: AllCrewWorld, toolName: string, token: string) {
    await dispatch(this, mcpRequest('tools/call', { name: toolName, arguments: {} }, token));
  },
);

When(
  'the {string} companion for {string} calls {string} on the MCP endpoint',
  async function (this: AllCrewWorld, clientName: string, userName: string, toolName: string) {
    await dispatch(this, mcpRequest('tools/call', { name: toolName, arguments: {} }, this.companionToken(userName, clientName)));
  },
);

When('the previous MCP access token calls {string} on the MCP endpoint', async function (this: AllCrewWorld, toolName: string) {
  if (!this.previousAccessToken) throw new Error('No previous MCP access token');
  await dispatch(this, mcpRequest('tools/call', { name: toolName, arguments: {} }, this.previousAccessToken));
});

When('the {string} companion for {string} lists MCP tools', async function (this: AllCrewWorld, clientName: string, userName: string) {
  await dispatch(this, mcpRequest('tools/list', {}, this.companionToken(userName, clientName)));
  const result = objectBody(this).result;
  if (!result || typeof result !== 'object' || !('tools' in result) || !Array.isArray(result.tools)) {
    throw new Error('MCP tool catalog is missing');
  }
  this.mcpTools = result.tools.map(toolListing);
});

Then('the protected resource is {string}', function (this: AllCrewWorld, resource: string) {
  assert.equal(objectBody(this).resource, resource);
});

Then('the authorization server is {string}', function (this: AllCrewWorld, issuer: string) {
  assert.deepEqual(objectBody(this).authorization_servers, [issuer]);
});

Then('the authorization server advertises the {string} grant', function (this: AllCrewWorld, grant: string) {
  const grants = objectBody(this).grant_types_supported;
  assert.ok(Array.isArray(grants) && grants.includes(grant));
});

Then('PKCE method {string} is advertised', function (this: AllCrewWorld, method: string) {
  const methods = objectBody(this).code_challenge_methods_supported;
  assert.ok(Array.isArray(methods) && methods.includes(method));
});

Then('dynamic client registration is advertised', function (this: AllCrewWorld) {
  assert.equal(objectBody(this).registration_endpoint, 'https://mcp.allcrewapp.com/register');
});

Then('public clients authenticate at the token endpoint with {string}', function (this: AllCrewWorld, method: string) {
  assert.deepEqual(objectBody(this).token_endpoint_auth_methods_supported, [method]);
});

Then('the MCP protocol version is {string}', function (this: AllCrewWorld, version: string) {
  const result = objectBody(this).result;
  assert.ok(result && typeof result === 'object' && 'protocolVersion' in result);
  assert.equal(result.protocolVersion, version);
});

Then('the MCP call is rejected with status {int}', function (this: AllCrewWorld, status: number) {
  assert.equal(this.mcpCall?.status, status);
});

Then('the MCP challenge points at the OAuth protected resource metadata', function (this: AllCrewWorld) {
  const header = this.mcpCall?.headers.get('www-authenticate') ?? '';
  assert.match(header, /^Bearer\b/);
  assert.ok(header.includes('resource_metadata="https://mcp.allcrewapp.com/.well-known/oauth-protected-resource"'));
});

Then('{string} is a read-only MCP tool', function (this: AllCrewWorld, name: string) {
  const tool = listedTool(this, name);
  assert.equal(tool.annotations.readOnlyHint, true);
  assert.equal(tool.annotations.destructiveHint, false);
  assert.equal(tool.annotations.idempotentHint, true);
});

Then('{string} is a mutating MCP tool', function (this: AllCrewWorld, name: string) {
  assert.equal(listedTool(this, name).annotations.readOnlyHint, false);
});

Then('{string} is not a destructive MCP tool', function (this: AllCrewWorld, name: string) {
  assert.equal(listedTool(this, name).annotations.destructiveHint, false);
});

Then('{string} is an idempotent MCP tool', function (this: AllCrewWorld, name: string) {
  assert.equal(listedTool(this, name).annotations.idempotentHint, true);
});

Then('{string} is not an idempotent MCP tool', function (this: AllCrewWorld, name: string) {
  assert.equal(listedTool(this, name).annotations.idempotentHint, false);
});

Then('every MCP tool has a plain-language description', function (this: AllCrewWorld) {
  const tools = this.mcpTools;
  assert.ok(tools && tools.length >= 7);
  for (const tool of tools) {
    assert.match(tool.description, /^[A-Z][\s\S]{40,}\.$/);
    assert.equal(tool.description.includes('readOnlyHint'), false);
    assert.equal(tool.description.includes('destructiveHint'), false);
    assert.equal(tool.description.includes('idempotentHint'), false);
  }
});

Then('the MCP tool result is an empty list of open private sessions', function (this: AllCrewWorld) {
  const result = objectBody(this).result;
  assert.ok(result && typeof result === 'object' && 'structuredContent' in result);
  const content = result.structuredContent;
  assert.ok(content && typeof content === 'object' && 'slots' in content);
  assert.deepEqual(content.slots, []);
});

async function packItem(
  world: AllCrewWorld,
  clientName: string,
  name: string,
  itemLabel: string,
  childName: string,
  title: string,
): Promise<void> {
  const checklist = world.checklist(title);
  const item = checklist.items.find((candidate) => candidate.label === itemLabel);
  if (!item) throw new Error(`Checklist ${title} has no item ${itemLabel}`);
  const child = childByName(world, childName);
  await world.service.packCompanionItem(world.companionToken(name, clientName), item.id, child.id);
}

async function bookCompanion(
  world: AllCrewWorld,
  clientName: string,
  name: string,
  start: string,
  end: string,
  roomName: string,
  childName: string,
  driverName: string,
): Promise<void> {
  const slot = world.slotByTime(start, end, roomName);
  const session = await world.service.bookCompanionSession(
    world.companionToken(name, clientName),
    slot.id,
    world.child(name, childName).id,
    driverName,
  );
  world.currentSlotId = session.id;
  world.bookedSlotIds.push(session.id);
}

function childByName(world: AllCrewWorld, childName: string): ChildState {
  const matches = new Map<string, ChildState>();
  for (const child of world.children.values()) {
    if (child.name === childName) matches.set(child.id, child);
  }
  if (matches.size !== 1) throw new Error(`Expected one child named ${childName}, found ${matches.size}`);
  const match = [...matches.values()][0];
  if (!match) throw new Error(`No child named ${childName}`);
  return match;
}

function checklistItem(world: AllCrewWorld, label: string): { label: string; packed: boolean } {
  const item = world.companionChecklist?.items.find((candidate) => candidate.label === label);
  if (!item) throw new Error(`Companion checklist has no item ${label}`);
  return item;
}

function slotRow(slot: { startsAt: string; endsAt: string; roomName: string; coachName: string }): {
  date: string;
  start: string;
  end: string;
  roomName: string;
  coachName: string;
} {
  return {
    date: slot.startsAt.slice(0, 10),
    start: slot.startsAt.slice(11, 16),
    end: slot.endsAt.slice(11, 16),
    roomName: slot.roomName,
    coachName: slot.coachName,
  };
}

function timelineRow(entry: TimelineEntry): {
  child: string;
  title: string;
  kind: string;
  date: string;
  start: string;
  end: string;
  driver: string;
} {
  return {
    child: entry.childName,
    title: entry.title,
    kind: entry.kind === 'private_session' ? 'private session' : entry.kind,
    date: entry.startsAt.slice(0, 10),
    start: entry.startsAt.slice(11, 16),
    end: entry.endsAt.slice(11, 16),
    driver: entry.driverName ?? '',
  };
}

const STREAMABLE_ACCEPT = 'application/json, text/event-stream';

async function dispatch(world: AllCrewWorld, request: Request): Promise<void> {
  const response = await handleRequest(request, world.service);
  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      body = text;
    }
  }
  world.mcpCall = { status: response.status, headers: response.headers, body };
  if (response.status >= 400) {
    const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    const code = typeof record.code === 'string' ? record.code : 'HTTP_ERROR';
    const message =
      typeof record.error_description === 'string'
        ? record.error_description
        : typeof record.message === 'string'
          ? record.message
          : `HTTP ${response.status}`;
    world.lastError = new DomainError(code, message);
    return;
  }
  world.lastError = null;
  world.completedActions += 1;
}

function mcpRequest(method: string, params: unknown, token?: string): Request {
  const headers: Record<string, string> = {
    accept: STREAMABLE_ACCEPT,
    'content-type': 'application/json',
  };
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request('https://mcp.allcrewapp.com/mcp', {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
}

function authorizeUrl(clientId: string, redirectUri: string, challenge: string | null): string {
  const url = new URL('https://mcp.allcrewapp.com/authorize');
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', 'allcrew');
  url.searchParams.set('state', 'marketplace');
  if (challenge) {
    url.searchParams.set('code_challenge', challenge);
    url.searchParams.set('code_challenge_method', 'S256');
  }
  return url.toString();
}

async function authorizeWithPkce(world: AllCrewWorld, clientName: string, userName: string): Promise<void> {
  const client = world.marketplaceClient(clientName);
  const verifier = newVerifier();
  client.verifier = verifier;
  client.userName = userName;
  const challenge = await pkceChallenge(verifier);
  await dispatch(
    world,
    new Request(authorizeUrl(client.clientId, client.redirectUri, challenge), {
      headers: { authorization: `Bearer ${world.actor(userName).token}` },
    }),
  );
  const location = world.mcpCall?.headers.get('location');
  if (!location) throw new Error('Authorization did not redirect');
  const redirected = new URL(location);
  assert.equal(redirected.searchParams.get('state'), 'marketplace');
  const code = redirected.searchParams.get('code');
  if (!code) throw new Error('Authorization redirect is missing the code');
  client.code = code;
}

async function exchangeCode(world: AllCrewWorld, clientName: string, verifier: string): Promise<void> {
  const client = world.marketplaceClient(clientName);
  if (!client.code) throw new Error(`No authorization code for ${clientName}`);
  await tokenRequest(world, {
    grant_type: 'authorization_code',
    code: client.code,
    redirect_uri: client.redirectUri,
    client_id: client.clientId,
    code_verifier: verifier,
  });
  if ((world.mcpCall?.status ?? 500) < 400 && client.userName) rememberToken(world, clientName);
}

async function tokenRequest(world: AllCrewWorld, fields: Record<string, string>): Promise<void> {
  await dispatch(
    world,
    new Request('https://mcp.allcrewapp.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields).toString(),
    }),
  );
}

function rememberToken(world: AllCrewWorld, clientName: string): void {
  const client = world.marketplaceClient(clientName);
  if (!client.userName) throw new Error(`No user for ${clientName}`);
  const body = objectBody(world);
  const accessToken = requiredString(body, 'access_token');
  client.refreshToken = requiredString(body, 'refresh_token');
  assert.equal(body.token_type, 'Bearer');
  assert.equal(body.expires_in, 3600);
  world.companions.set(world.companionKey(client.userName, clientName), accessToken);
}

function objectBody(world: AllCrewWorld): Record<string, unknown> {
  const body = world.mcpCall?.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('MCP response was not a JSON object');
  return body as Record<string, unknown>;
}

function requiredString(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  if (typeof value !== 'string' || value.length === 0) throw new Error(`MCP response is missing ${key}`);
  return value;
}

function toolListing(value: unknown): McpToolListing {
  if (!value || typeof value !== 'object') throw new Error('MCP tool listing is invalid');
  const record = value as Record<string, unknown>;
  const annotations = record.annotations;
  if (!annotations || typeof annotations !== 'object') throw new Error('MCP tool is missing annotations');
  const hints = annotations as Record<string, unknown>;
  if (typeof record.name !== 'string' || typeof record.description !== 'string') {
    throw new Error('MCP tool is missing a name or description');
  }
  if (
    typeof hints.readOnlyHint !== 'boolean' ||
    typeof hints.destructiveHint !== 'boolean' ||
    typeof hints.idempotentHint !== 'boolean'
  ) {
    throw new Error(`MCP tool ${record.name} is missing safety annotations`);
  }
  return {
    name: record.name,
    description: record.description,
    annotations: {
      readOnlyHint: hints.readOnlyHint,
      destructiveHint: hints.destructiveHint,
      idempotentHint: hints.idempotentHint,
    },
  };
}

function listedTool(world: AllCrewWorld, name: string): McpToolListing {
  const tool = world.mcpTools?.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`MCP catalog has no ${name}`);
  return tool;
}

function newVerifier(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString('base64url');
}
