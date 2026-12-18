import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { WAIVED_COACH_SEAT_PRICE_USD } from '../../src/domain/access.ts';
import { INVITE_CODE_PATTERN } from '../../src/domain/deps.ts';
import { addDays } from '../../src/domain/time.ts';
import { EVENT_LABELS, fromLabel } from '../support/labels.ts';
import {
  ensureCoach,
  ensureParent,
  ensureRosterChild,
  ensureRosterCount,
  linkParentToChild,
  rememberChild,
  setPayingParentCount,
} from '../support/people.ts';
import type { AllCrewWorld } from '../support/world.ts';

async function ensureActor(world: AllCrewWorld, name: string): Promise<void> {
  const existing = world.actors.get(name);
  if (existing?.token) return;
  if (/coach|leader/i.test(name)) await ensureCoach(world, name);
  else await ensureParent(world, name);
}

function childIn(world: AllCrewWorld, childName: string, orgName?: string) {
  const matches = [...world.children.values()].filter(
    (child) => child.name === childName && (orgName === undefined || child.organizationName === orgName),
  );
  const unique = [...new Map(matches.map((child) => [child.id, child])).values()];
  if (unique.length !== 1) throw new Error(`Expected one child named ${childName}, found ${unique.length}`);
  const match = unique[0];
  if (!match) throw new Error(`No child named ${childName}`);
  return match;
}

function familyInvite(world: AllCrewWorld, childName: string, orgName: string) {
  const matches = world.familyInvites.filter((invite) => invite.childName === childName && invite.organizationName === orgName);
  const invite = matches[matches.length - 1];
  if (!invite) throw new Error(`No family invite for ${childName} in ${orgName}`);
  return invite;
}

function leaderInvite(world: AllCrewWorld, orgName: string) {
  const matches = world.leaderInvites.filter((invite) => invite.organizationName === orgName);
  const invite = matches[matches.length - 1];
  if (!invite) throw new Error(`No leader invite for ${orgName}`);
  return invite;
}

async function rememberFamily(world: AllCrewWorld, name: string, childName: string, orgName: string): Promise<string> {
  const child = childIn(world, childName, orgName);
  const invite = await world.service.generateFamilyInvite(world.actor(name).token, world.org(orgName).id, child.id);
  world.familyInvites.push({ code: invite.code, childName, organizationName: orgName, redeemedBy: null });
  world.lastFamilyCode = invite.code;
  return invite.code;
}

async function rememberLeader(world: AllCrewWorld, name: string, orgName: string): Promise<string> {
  const invite = await world.service.generateLeaderInvite(world.actor(name).token, world.org(orgName).id);
  world.leaderInvites.push({ code: invite.code, organizationName: orgName, redeemedBy: null });
  world.lastLeaderCode = invite.code;
  return invite.code;
}

async function redeemCode(world: AllCrewWorld, name: string, code: string, childName: string | null, orgName: string): Promise<void> {
  await ensureActor(world, name);
  const redeemed = await world.service.redeemInvite(world.actor(name).token, code);
  if (redeemed.invite.kind === 'family' && childName) {
    const stored = world.familyInvites.find((invite) => invite.code === code);
    if (stored) stored.redeemedBy = name;
    const child = childIn(world, childName, orgName);
    rememberChild(world, child, orgName, name);
  }
  if (redeemed.invite.kind === 'leader') {
    const stored = world.leaderInvites.find((invite) => invite.code === code);
    if (stored) stored.redeemedBy = name;
  }
}

Given('the full-roster setup window for {string} has ended', function (this: AllCrewWorld, orgName: string) {
  this.closedSetup.add(orgName);
});

Given('{string} redeemed a family invite code for {string} in {string}', async function (this: AllCrewWorld, name: string, childName: string, orgName: string) {
  await this.succeed(() => linkParentToChild(this, name, childName, orgName));
});

Given(
  '{string} is a Free parent linked to {string} in {string}',
  async function (this: AllCrewWorld, name: string, childName: string, orgName: string) {
    await this.succeed(async () => {
      await linkParentToChild(this, name, childName, orgName);
      assert.equal(await this.service.hasProEntitlement(this.actor(name).token), false);
    });
  },
);

Given('{string} has a paid AllCrew Pro subscription', async function (this: AllCrewWorld, name: string) {
  await this.succeed(async () => {
    await ensureActor(this, name);
    await this.service.grantEntitlement({
      userId: this.actor(name).userId,
      source: 'revenuecat',
      endsAt: '2027-12-31T12:00:00',
      status: 'active',
    });
  });
});

Given('{string} does not have a paid AllCrew Pro subscription', async function (this: AllCrewWorld, name: string) {
  await this.succeed(async () => {
    await ensureActor(this, name);
    await this.service.grantEntitlement({
      userId: this.actor(name).userId,
      source: 'revenuecat',
      endsAt: '2000-01-01T00:00:00',
      status: 'expired',
    });
  });
});

Given('{string} is on the AllCrew Pro trial', async function (this: AllCrewWorld, name: string) {
  await this.succeed(async () => {
    await ensureActor(this, name);
    await this.service.grantEntitlement({
      userId: this.actor(name).userId,
      source: 'trial',
      endsAt: addDays(this.clock, 7),
      status: 'active',
    });
  });
});

Given(
  '{string} is an active paying AllCrew Pro parent in {string}',
  async function (this: AllCrewWorld, name: string, orgName: string) {
    await this.succeed(async () => {
      await ensureParent(this, name);
      await this.service.grantEntitlement({
        userId: this.actor(name).userId,
        source: 'revenuecat',
        endsAt: '2027-12-31T12:00:00',
        status: 'active',
      });
      await this.service.ensureMembership(this.actor(name).userId, this.org(orgName).id, 'parent');
    });
  },
);

Given(
  '{string} is a parent member of {string} on the AllCrew Pro trial',
  async function (this: AllCrewWorld, name: string, orgName: string) {
    await this.succeed(async () => {
      await ensureParent(this, name);
      await this.service.grantEntitlement({
        userId: this.actor(name).userId,
        source: 'trial',
        endsAt: addDays(this.clock, 7),
        status: 'active',
      });
      await this.service.ensureMembership(this.actor(name).userId, this.org(orgName).id, 'parent');
    });
  },
);

When(
  '{string} logs in from device id {string} with email {string} and password {string}',
  async function (this: AllCrewWorld, name: string, deviceId: string, email: string, password: string) {
    await this.succeed(async () => {
      const session = await this.service.login({ email, password, deviceId });
      assert.equal(session.user.name, name);
      this.actors.set(name, {
        name,
        userId: session.user.id,
        email,
        token: session.token,
        role: session.user.role,
      });
      const devices = this.deviceTokens.get(name) ?? new Map<string, string>();
      devices.set(deviceId, session.token);
      this.deviceTokens.set(name, devices);
    });
  },
);

When('{string} calls the API from device id {string}', async function (this: AllCrewWorld, name: string, deviceId: string) {
  const token = this.deviceTokens.get(name)?.get(deviceId);
  if (!token) throw new Error(`No token for ${name} on ${deviceId}`);
  await this.attempt(() => this.service.listOrganizations(token));
});

Then('{string} has {int} active devices', async function (this: AllCrewWorld, name: string, count: number) {
  const devices = await this.service.listActiveDevices(this.actor(name).token);
  assert.equal(devices.length, count);
});

Then('device id {string} is an active device for {string}', async function (this: AllCrewWorld, deviceId: string, name: string) {
  const devices = await this.service.listActiveDevices(this.actor(name).token);
  assert.equal(devices.some((device) => device.deviceId === deviceId), true);
});

Then('device id {string} is not an active device for {string}', async function (this: AllCrewWorld, deviceId: string, name: string) {
  const devices = await this.service.listActiveDevices(this.actor(name).token);
  assert.equal(devices.some((device) => device.deviceId === deviceId), false);
});

Then('the call from device id {string} is allowed for {string}', function (this: AllCrewWorld, _deviceId: string, _name: string) {
  assert.equal(this.lastError, null);
});

When(
  '{string} adds the child {string} born on {string} to the roster of {string}',
  async function (this: AllCrewWorld, name: string, childName: string, birthDate: string, orgName: string) {
    await this.succeed(async () => {
      const child = await this.service.addRosterChild(this.actor(name).token, {
        organizationId: this.org(orgName).id,
        name: childName,
        birthDate,
      });
      rememberChild(this, child, orgName, null);
    });
  },
);

When(
  '{string} attempts to add the child {string} born on {string} to the roster of {string}',
  async function (this: AllCrewWorld, name: string, childName: string, birthDate: string, orgName: string) {
    await this.attempt(() =>
      this.service.addRosterChild(this.actor(name).token, {
        organizationId: this.org(orgName).id,
        name: childName,
        birthDate,
      }),
    );
  },
);

When(
  '{string} generates a family invite code for {string} in {string}',
  async function (this: AllCrewWorld, name: string, childName: string, orgName: string) {
    await this.succeed(() => rememberFamily(this, name, childName, orgName));
  },
);

When(
  '{string} redeems the family invite code for {string} in {string}',
  async function (this: AllCrewWorld, name: string, childName: string, orgName: string) {
    await this.succeed(() => redeemCode(this, name, familyInvite(this, childName, orgName).code, childName, orgName));
  },
);

When(
  '{string} attempts to redeem the family invite code for {string} in {string}',
  async function (this: AllCrewWorld, name: string, childName: string, orgName: string) {
    await this.attempt(() => redeemCode(this, name, familyInvite(this, childName, orgName).code, childName, orgName));
  },
);

When('{string} redeems that family invite code', async function (this: AllCrewWorld, name: string) {
  await this.succeed(async () => {
    const code = this.lastFamilyCode;
    if (!code) throw new Error('No family invite code is in progress');
    const stored = this.familyInvites.find((invite) => invite.code === code);
    if (!stored) throw new Error('No family invite code is in progress');
    await redeemCode(this, name, code, stored.childName, stored.organizationName);
  });
});

When('{string} attempts to redeem that family invite code', async function (this: AllCrewWorld, name: string) {
  await this.attempt(async () => {
    const code = this.lastFamilyCode;
    if (!code) throw new Error('No family invite code is in progress');
    const stored = this.familyInvites.find((invite) => invite.code === code);
    if (!stored) throw new Error('No family invite code is in progress');
    await redeemCode(this, name, code, stored.childName, stored.organizationName);
  });
});

When('{string} attempts to redeem invite code {string}', async function (this: AllCrewWorld, name: string, code: string) {
  await this.attempt(() => this.service.redeemInvite(this.actor(name).token, code));
});

When(
  '{string} attempts to redeem the family invite code redeemed by {string} for {string}',
  async function (this: AllCrewWorld, name: string, adult: string, childName: string) {
    await this.attempt(async () => {
      const stored = this.familyInvites.find((invite) => invite.redeemedBy === adult && invite.childName === childName);
      if (!stored) throw new Error(`No family invite redeemed by ${adult} for ${childName}`);
      await redeemCode(this, name, stored.code, childName, stored.organizationName);
    });
  },
);

Then(
  'the family invite code for {string} in {string} is tied to {string}',
  async function (this: AllCrewWorld, childName: string, orgName: string, tiedName: string) {
    const stored = familyInvite(this, childName, orgName);
    const invite = await this.service.getInvite(this.actor(this.org(orgName).leaderName).token, stored.code);
    assert.equal(invite.childId, childIn(this, tiedName, orgName).id);
  },
);

Then('the family invite code for {string} in {string} is 6 characters', function (this: AllCrewWorld, childName: string, orgName: string) {
  assert.match(familyInvite(this, childName, orgName).code, INVITE_CODE_PATTERN);
});

Then(
  'the family invite code for {string} in {string} has not been redeemed',
  async function (this: AllCrewWorld, childName: string, orgName: string) {
    const stored = familyInvite(this, childName, orgName);
    const invite = await this.service.getInvite(this.actor(this.org(orgName).leaderName).token, stored.code);
    assert.equal(invite.redeemedBy, null);
    assert.equal(invite.redeemedAt, null);
  },
);

Then('that family invite code records {string} as its redeemer', async function (this: AllCrewWorld, name: string) {
  const code = this.lastFamilyCode;
  if (!code) throw new Error('No family invite code is in progress');
  const stored = this.familyInvites.find((invite) => invite.code === code);
  if (!stored) throw new Error('No family invite code is in progress');
  const invite = await this.service.getInvite(this.actor(this.org(stored.organizationName).leaderName).token, code);
  assert.equal(invite.redeemedBy, this.actor(name).userId);
});

Then(
  'that family invite code is not the family invite code redeemed by {string} for {string}',
  function (this: AllCrewWorld, name: string, childName: string) {
    const stored = this.familyInvites.find((invite) => invite.redeemedBy === name && invite.childName === childName);
    if (!stored) throw new Error(`No family invite redeemed by ${name} for ${childName}`);
    assert.notEqual(this.lastFamilyCode, stored.code);
  },
);

When('{string} generates a leader invite code for {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  await this.succeed(() => rememberLeader(this, name, orgName));
});

Then('the leader invite code for {string} is 6 characters', function (this: AllCrewWorld, orgName: string) {
  assert.match(leaderInvite(this, orgName).code, INVITE_CODE_PATTERN);
});

When('{string} redeems the leader invite code for {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  await this.succeed(() => redeemCode(this, name, leaderInvite(this, orgName).code, null, orgName));
});

When('{string} redeems that leader invite code', async function (this: AllCrewWorld, name: string) {
  await this.succeed(async () => {
    const code = this.lastLeaderCode;
    if (!code) throw new Error('No leader invite code is in progress');
    const stored = this.leaderInvites.find((invite) => invite.code === code);
    if (!stored) throw new Error('No leader invite code is in progress');
    await redeemCode(this, name, code, null, stored.organizationName);
  });
});

When('{string} attempts to redeem that leader invite code', async function (this: AllCrewWorld, name: string) {
  await this.attempt(async () => {
    const code = this.lastLeaderCode;
    if (!code) throw new Error('No leader invite code is in progress');
    const stored = this.leaderInvites.find((invite) => invite.code === code);
    if (!stored) throw new Error('No leader invite code is in progress');
    await redeemCode(this, name, code, null, stored.organizationName);
  });
});

Then('that leader invite code records {string} as its redeemer', async function (this: AllCrewWorld, name: string) {
  const code = this.lastLeaderCode;
  if (!code) throw new Error('No leader invite code is in progress');
  const stored = this.leaderInvites.find((invite) => invite.code === code);
  if (!stored) throw new Error('No leader invite code is in progress');
  const invite = await this.service.getInvite(this.actor(this.org(stored.organizationName).leaderName).token, code);
  assert.equal(invite.redeemedBy, this.actor(name).userId);
});

When(
  '{string} attempts to redeem the leader invite code redeemed by {string} for {string}',
  async function (this: AllCrewWorld, name: string, adult: string, orgName: string) {
    await this.attempt(async () => {
      const stored = this.leaderInvites.find((invite) => invite.redeemedBy === adult && invite.organizationName === orgName);
      if (!stored) throw new Error(`No leader invite redeemed by ${adult} for ${orgName}`);
      await redeemCode(this, name, stored.code, null, orgName);
    });
  },
);

async function issueLeaderCode(world: AllCrewWorld, orgName: string): Promise<string> {
  const org = world.org(orgName);
  return rememberLeader(world, org.leaderName, orgName);
}

When('{string} redeems a new leader invite code for {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  await this.succeed(async () => {
    const code = await issueLeaderCode(this, orgName);
    await redeemCode(this, name, code, null, orgName);
  });
});

When('{string} attempts to redeem a new leader invite code for {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  await this.attempt(async () => {
    const code = await issueLeaderCode(this, orgName);
    await redeemCode(this, name, code, null, orgName);
  });
});

When('{string} links their account to {string} in {string}', async function (this: AllCrewWorld, name: string, childName: string, orgName: string) {
  await this.succeed(async () => {
    const child = childIn(this, childName, orgName);
    await this.service.linkOwnAccount(this.actor(name).token, this.org(orgName).id, child.id);
    rememberChild(this, child, orgName, name);
  });
});

When(
  '{string} attempts to link their account to {string} in {string}',
  async function (this: AllCrewWorld, name: string, childName: string, orgName: string) {
    await this.attempt(() => {
      const child = childIn(this, childName, orgName);
      return this.service.linkOwnAccount(this.actor(name).token, this.org(orgName).id, child.id);
    });
  },
);

Then('{string} is linked to {string} in {string}', async function (this: AllCrewWorld, name: string, childName: string, orgName: string) {
  if (this.stepKind === 'Context') {
    await this.succeed(() => linkParentToChild(this, name, childName, orgName));
    return;
  }
  const child = childIn(this, childName, orgName);
  assert.equal(await this.service.isLinkedTo(this.actor(name).token, child.id), true);
});

Then('{string} is not linked to {string} in {string}', async function (this: AllCrewWorld, name: string, childName: string, orgName: string) {
  await ensureActor(this, name);
  const child = [...this.children.values()].find((candidate) => candidate.name === childName && candidate.organizationName === orgName);
  if (!child) return;
  assert.equal(await this.service.isLinkedTo(this.actor(name).token, child.id), false);
});

Then('{string} is not a leader of {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  await ensureActor(this, name);
  assert.equal(await this.service.hasMembershipRole(this.actor(name).token, this.org(orgName).id, 'leader'), false);
});

Then('{string} has {int} linked adults in {string}', async function (this: AllCrewWorld, childName: string, count: number, orgName: string) {
  const child = childIn(this, childName, orgName);
  const actual = await this.service.linkedAdultCount(this.actor(this.org(orgName).leaderName).token, child.id);
  assert.equal(actual, count);
});

Then('{string} is on the roster of {string}', async function (this: AllCrewWorld, childName: string, orgName: string) {
  if (this.stepKind === 'Context') {
    await this.succeed(() => ensureRosterChild(this, orgName, childName));
    return;
  }
  const roster = await this.service.listRoster(this.actor(this.org(orgName).leaderName).token, this.org(orgName).id);
  assert.equal(roster.some((child) => child.name === childName), true);
});

Then('{string} is not on the roster of {string}', async function (this: AllCrewWorld, childName: string, orgName: string) {
  const roster = await this.service.listRoster(this.actor(this.org(orgName).leaderName).token, this.org(orgName).id);
  assert.equal(roster.some((child) => child.name === childName), false);
});

Then('the roster of {string} has {int} children', async function (this: AllCrewWorld, orgName: string, count: number) {
  if (this.stepKind === 'Context') {
    await this.succeed(() => ensureRosterCount(this, orgName, count));
    return;
  }
  const roster = await this.service.listRoster(this.actor(this.org(orgName).leaderName).token, this.org(orgName).id);
  assert.equal(roster.length, count);
});

Then('the roster of {string} includes {string}', function (this: AllCrewWorld, orgName: string, childName: string) {
  assert.ok(this.listedRoster, 'The roster has not been listed');
  assert.equal(this.listedRoster.includes(childName), true);
  void orgName;
});

When('{string} lists their organizations', async function (this: AllCrewWorld, name: string) {
  await this.succeed(async () => {
    const organizations = await this.service.listOrganizations(this.actor(name).token);
    this.listedOrganizations = organizations.map((organization) => organization.name);
  });
});

Then('their organizations include {string}', function (this: AllCrewWorld, orgName: string) {
  assert.ok(this.listedOrganizations, 'Organizations have not been listed');
  assert.equal(this.listedOrganizations.includes(orgName), true);
});

When('{string} lists the roster of {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  await this.succeed(async () => {
    const roster = await this.service.listRoster(this.actor(name).token, this.org(orgName).id);
    this.listedRoster = roster.map((child) => child.name);
  });
});

When('{string} lists their children', async function (this: AllCrewWorld, name: string) {
  await this.succeed(async () => {
    const children = await this.service.listMyChildren(this.actor(name).token);
    this.listedChildren = children.map((child) => ({
      name: child.name,
      organizationName: [...this.orgs.values()].find((org) => org.id === child.organizationId)?.name ?? '',
    }));
  });
});

Then('their children include {string} in {string}', function (this: AllCrewWorld, childName: string, orgName: string) {
  assert.ok(this.listedChildren, 'Children have not been listed');
  assert.equal(
    this.listedChildren.some((child) => child.name === childName && child.organizationName === orgName),
    true,
  );
});

When('{string} lists events for {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  await this.succeed(async () => {
    const events = await this.service.listEvents(this.actor(name).token, this.org(orgName).id);
    this.listedEvents = events.map((event) => ({ name: event.name, kind: event.kind }));
  });
});

Then(
  'their events for {string} include the {string} {string}',
  function (this: AllCrewWorld, _orgName: string, kindLabel: string, eventName: string) {
    assert.ok(this.listedEvents, 'Events have not been listed');
    const event = this.listedEvents.find((candidate) => candidate.name === eventName);
    assert.ok(event, `${eventName} is not in the listed events`);
    assert.equal(event.kind, fromLabel(EVENT_LABELS, kindLabel, 'event kind'));
  },
);

When('{string} lists sub-groups for {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  await this.succeed(async () => {
    const subgroups = await this.service.listSubgroups(this.actor(name).token, this.org(orgName).id);
    this.listedSubgroups = subgroups.map((subgroup) => subgroup.name);
  });
});

Then('their sub-groups for {string} include {string}', function (this: AllCrewWorld, _orgName: string, subgroupName: string) {
  assert.ok(this.listedSubgroups, 'Sub-groups have not been listed');
  assert.equal(this.listedSubgroups.includes(subgroupName), true);
});

When('{string} lists checklists for event {string}', async function (this: AllCrewWorld, name: string, eventName: string) {
  await this.succeed(async () => {
    const checklists = await this.service.listChecklists(this.actor(name).token, 'event', this.event(eventName).id);
    this.listedChecklists = checklists.map((checklist) => checklist.title);
  });
});

When('{string} lists checklists for sub-group {string}', async function (this: AllCrewWorld, name: string, subgroupName: string) {
  await this.succeed(async () => {
    const checklists = await this.service.listChecklists(this.actor(name).token, 'subgroup', this.subgroup(subgroupName).id);
    this.listedChecklists = checklists.map((checklist) => checklist.title);
  });
});

Then('their checklists for event {string} include {string}', function (this: AllCrewWorld, _eventName: string, title: string) {
  assert.ok(this.listedChecklists, 'Checklists have not been listed');
  assert.equal(this.listedChecklists.includes(title), true);
});

Then('their checklists for sub-group {string} include {string}', function (this: AllCrewWorld, _subgroupName: string, title: string) {
  assert.ok(this.listedChecklists, 'Checklists have not been listed');
  assert.equal(this.listedChecklists.includes(title), true);
});

Then(
  '{string} sees {string} has completed {int} of {int} items on checklist {string}',
  async function (this: AllCrewWorld, viewer: string, childName: string, completed: number, total: number, title: string) {
    const child = childIn(this, childName);
    const progress = await this.service.getChecklistProgress(this.actor(viewer).token, this.checklist(title).id, child.id);
    assert.equal(progress.completed, completed);
    assert.equal(progress.total, total);
  },
);

Then(
  '{string} sees {string} is still open for {string} on checklist {string}',
  async function (this: AllCrewWorld, viewer: string, itemLabel: string, childName: string, title: string) {
    const child = childIn(this, childName);
    const progress = await this.service.getChecklistProgress(this.actor(viewer).token, this.checklist(title).id, child.id);
    const item = progress.items.find((candidate) => candidate.label === itemLabel);
    assert.ok(item, `${itemLabel} is not on ${title}`);
    assert.equal(item.completed, false);
  },
);

Then('{string} has {int} active paying AllCrew Pro parents', async function (this: AllCrewWorld, orgName: string, count: number) {
  if (this.stepKind === 'Context') {
    await this.succeed(() => setPayingParentCount(this, orgName, count));
    return;
  }
  const access = await this.service.organizationAccess(this.actor(this.org(orgName).leaderName).token, this.org(orgName).id);
  assert.equal(access.payingParentCount, count);
});

When('{string} drops to {int} active paying AllCrew Pro parents', async function (this: AllCrewWorld, orgName: string, count: number) {
  await this.succeed(() => setPayingParentCount(this, orgName, count));
});

Then('{string} has {int} waived coach seats', async function (this: AllCrewWorld, orgName: string, count: number) {
  const access = await this.service.organizationAccess(this.actor(this.org(orgName).leaderName).token, this.org(orgName).id);
  assert.equal(access.waivedCoachSeats, count);
});

Then('{string} has {int} coaches in the free coach sandbox', async function (this: AllCrewWorld, orgName: string, count: number) {
  const access = await this.service.organizationAccess(this.actor(this.org(orgName).leaderName).token, this.org(orgName).id);
  assert.equal(access.leaderCount, count);
});

Then('the roster of {string} is unlocked', async function (this: AllCrewWorld, orgName: string) {
  const access = await this.service.organizationAccess(this.actor(this.org(orgName).leaderName).token, this.org(orgName).id);
  assert.equal(access.rosterUnlocked, true);
});

Then('a waived coach seat costs {string}', function (this: AllCrewWorld, price: string) {
  const amount = WAIVED_COACH_SEAT_PRICE_USD;
  const formatted = Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
  assert.equal(formatted, price);
});

Then('{string} has AllCrew Pro waived', async function (this: AllCrewWorld, name: string) {
  assert.equal(await this.service.hasWaivedCoachSeat(this.actor(name).token), true);
});

Then('{string} does not have AllCrew Pro waived', async function (this: AllCrewWorld, name: string) {
  assert.equal(await this.service.hasWaivedCoachSeat(this.actor(name).token), false);
});
