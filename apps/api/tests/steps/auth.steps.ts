import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { INVITE_CODE_PATTERN } from '../../src/domain/deps.ts';
import { fromLabel, ORGANIZATION_LABELS } from '../support/labels.ts';
import { ensureCoach, ensureLeader, ensureParent, joinOrganization, leadOrganization, linkChild } from '../support/people.ts';
import { REFUSALS } from '../support/refusals.ts';
import type { AllCrewWorld } from '../support/world.ts';

When(
  '{string} signs up as a coach\\/leader with email {string} and password {string}',
  async function (this: AllCrewWorld, name: string, email: string, password: string) {
    await this.succeed(async () => {
      const user = await this.service.signup({ name, email, password, role: 'coach' });
      this.actors.set(name, { name, userId: user.id, email, token: null, role: 'coach' });
    });
  },
);

When(
  '{string} signs up as a parent with email {string} and password {string}',
  async function (this: AllCrewWorld, name: string, email: string, password: string) {
    await this.succeed(async () => {
      const user = await this.service.signup({ name, email, password, role: 'parent' });
      this.actors.set(name, { name, userId: user.id, email, token: null, role: 'parent' });
    });
  },
);

Given(
  '{string} has signed up as a coach\\/leader with email {string} and password {string}',
  async function (this: AllCrewWorld, name: string, email: string, password: string) {
    await this.succeed(async () => {
      const user = await this.service.signup({ name, email, password, role: 'coach' });
      this.actors.set(name, { name, userId: user.id, email, token: null, role: 'coach' });
    });
  },
);

When(
  '{string} logs in with email {string} and password {string}',
  async function (this: AllCrewWorld, name: string, email: string, password: string) {
    await this.succeed(async () => {
      const session = await this.service.login({ email, password });
      assert.equal(session.user.name, name);
      this.actors.set(name, {
        name,
        userId: session.user.id,
        email,
        token: session.token,
        role: session.user.role,
      });
    });
  },
);

When(
  '{string} attempts to log in with email {string} and password {string}',
  async function (this: AllCrewWorld, _name: string, email: string, password: string) {
    await this.attempt(async () => {
      await this.service.login({ email, password });
    });
  },
);

Given('{string} is a signed-in coach\\/leader', async function (this: AllCrewWorld, name: string) {
  await this.succeed(() => ensureCoach(this, name));
});

Given('{string} is a signed-in parent', async function (this: AllCrewWorld, name: string) {
  await this.succeed(() => ensureParent(this, name));
});

Given(
  '{string} leads the {string} organization {string}',
  async function (this: AllCrewWorld, name: string, typeLabel: string, orgName: string) {
    await this.succeed(() => leadOrganization(this, name, typeLabel, orgName));
  },
);

async function createOrganization(world: AllCrewWorld, name: string, typeLabel: string, orgName: string): Promise<void> {
  const actor = world.actor(name);
  const organization = await world.service.createOrganization(actor.token, {
    name: orgName,
    type: fromLabel(ORGANIZATION_LABELS, typeLabel, 'organization type'),
  });
  world.orgs.set(orgName, {
    id: organization.id,
    name: organization.name,
    type: organization.type,
    inviteCode: organization.inviteCode,
    leaderName: name,
  });
}

When(
  '{string} creates a {string} organization named {string}',
  async function (this: AllCrewWorld, name: string, typeLabel: string, orgName: string) {
    await this.succeed(() => createOrganization(this, name, typeLabel, orgName));
  },
);

When(
  '{string} attempts to create a {string} organization named {string}',
  async function (this: AllCrewWorld, name: string, typeLabel: string, orgName: string) {
    await this.attempt(() => createOrganization(this, name, typeLabel, orgName));
  },
);

When('{string} joins {string} with its invite code', async function (this: AllCrewWorld, name: string, orgName: string) {
  await this.succeed(() => joinOrganization(this, name, orgName));
});

When(
  '{string} attempts to join {string} with its invite code',
  async function (this: AllCrewWorld, name: string, orgName: string) {
    await this.attempt(() => joinOrganization(this, name, orgName));
  },
);

When(
  '{string} attempts to join with invite code {string}',
  async function (this: AllCrewWorld, name: string, inviteCode: string) {
    await this.attempt(async () => {
      await this.service.joinOrganization(this.actor(name).token, inviteCode);
    });
  },
);

When(
  '{string} links the child {string} born on {string} to {string}',
  async function (this: AllCrewWorld, parentName: string, childName: string, birthDate: string, orgName: string) {
    await this.succeed(() => linkChild(this, parentName, childName, birthDate, orgName));
  },
);

When(
  '{string} attempts to link the child {string} born on {string} to {string}',
  async function (this: AllCrewWorld, parentName: string, childName: string, birthDate: string, orgName: string) {
    await this.attempt(() => linkChild(this, parentName, childName, birthDate, orgName));
  },
);

Then('{string} is signed in as a coach\\/leader', function (this: AllCrewWorld, name: string) {
  assert.equal(this.actor(name).role, 'coach');
});

Then('{string} is signed in as a parent', function (this: AllCrewWorld, name: string) {
  assert.equal(this.actor(name).role, 'parent');
});

Then('{string} is a {string} organization', function (this: AllCrewWorld, orgName: string, typeLabel: string) {
  const org = this.org(orgName);
  assert.equal(org.type, fromLabel(ORGANIZATION_LABELS, typeLabel, 'organization type'));
  assert.equal(org.name, orgName);
});

Then('{string} has a 6-character invite code', function (this: AllCrewWorld, orgName: string) {
  assert.match(this.org(orgName).inviteCode, INVITE_CODE_PATTERN);
});

Then('{string} is a leader of {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  if (this.stepKind === 'Context') {
    await this.succeed(() => ensureLeader(this, name, orgName));
    return;
  }
  assert.equal(await this.service.hasMembershipRole(this.actor(name).token, this.org(orgName).id, 'leader'), true);
});

Then('{string} is a parent member of {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  assert.equal(await this.service.hasMembershipRole(this.actor(name).token, this.org(orgName).id, 'parent'), true);
});

Then(
  '{string} is a child of {string} in {string}',
  async function (this: AllCrewWorld, childName: string, parentName: string, orgName: string) {
    const child = this.child(parentName, childName);
    const loaded = await this.service.getChild(this.actor(parentName).token, child.id);
    assert.equal(loaded.name, childName);
    assert.equal(loaded.organizationId, this.org(orgName).id);
    assert.equal(loaded.parentUserId, this.actor(parentName).userId);
  },
);

Then('{string} was born on {string}', async function (this: AllCrewWorld, childName: string, birthDate: string) {
  const matches = [...new Map([...this.children.values()].map((child) => [child.id, child])).values()].filter(
    (child) => child.name === childName,
  );
  assert.equal(matches.length, 1);
  const match = matches[0];
  if (!match) throw new Error(`No child named ${childName}`);
  const viewer = match.parentName ? this.actor(match.parentName) : this.actor(this.org(match.organizationName).leaderName);
  const loaded = await this.service.getChild(viewer.token, match.id);
  assert.equal(loaded.birthDate, birthDate);
});

Then('the action is refused because {string}', function (this: AllCrewWorld, reason: string) {
  assert.ok(this.lastError, 'expected the action to be refused');
  const code = REFUSALS[reason];
  assert.ok(code, `No refusal code is mapped for "${reason}"`);
  assert.equal(this.lastError.code, code);
});

Given('the current date is {string}', function (this: AllCrewWorld, date: string) {
  this.setDate(date);
});
