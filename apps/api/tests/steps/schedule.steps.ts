import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { addCoachToOrganization, grantPro, joinWithChildren } from '../support/people.ts';
import { EVENT_LABELS, fromLabel, SUBGROUP_LABELS } from '../support/labels.ts';
import type { AllCrewWorld } from '../support/world.ts';

Given('{string} has AllCrew Pro', async function (this: AllCrewWorld, name: string) {
  await this.succeed(() => grantPro(this, name));
});

Given('{string} has AllCrew Pro until {string}', async function (this: AllCrewWorld, name: string, date: string) {
  await this.succeed(() => grantPro(this, name, `${date}T12:00:00`));
});

Given('{string} is a coach\\/leader in {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  await this.succeed(() => addCoachToOrganization(this, name, orgName));
});

Given(
  '{string} is a parent member of {string} with children {string} and {string}',
  async function (this: AllCrewWorld, parentName: string, orgName: string, first: string, second: string) {
    await this.succeed(() => joinWithChildren(this, parentName, orgName, [first, second]));
  },
);

Given(
  '{string} is a Free parent in {string} with child {string}',
  async function (this: AllCrewWorld, parentName: string, orgName: string, childName: string) {
    await this.succeed(async () => {
      await joinWithChildren(this, parentName, orgName, [childName]);
      const active = await this.service.hasProEntitlement(this.actor(parentName).token);
      assert.equal(active, false);
    });
  },
);

When(
  '{string} schedules a {string} named {string} for {string} on {string} from {string} to {string} at {string}',
  async function (
    this: AllCrewWorld,
    name: string,
    kindLabel: string,
    eventName: string,
    orgName: string,
    date: string,
    start: string,
    end: string,
    location: string,
  ) {
    await this.succeed(async () => {
      const event = await this.service.scheduleEvent(this.actor(name).token, {
        organizationId: this.org(orgName).id,
        name: eventName,
        kind: fromLabel(EVENT_LABELS, kindLabel, 'event kind'),
        date,
        start,
        end,
        location,
      });
      this.events.set(eventName, { id: event.id, name: eventName, organizationName: orgName });
    });
  },
);

When(
  '{string} creates a {string} named {string} in {string}',
  async function (this: AllCrewWorld, name: string, kindLabel: string, subgroupName: string, orgName: string) {
    await this.succeed(async () => {
      const subgroup = await this.service.createSubgroup(this.actor(name).token, {
        organizationId: this.org(orgName).id,
        name: subgroupName,
        kind: fromLabel(SUBGROUP_LABELS, kindLabel, 'sub-group kind'),
      });
      this.subgroups.set(subgroupName, { id: subgroup.id, name: subgroupName, organizationName: orgName });
    });
  },
);

When(
  '{string} assigns {string} to {string} as {string}',
  async function (this: AllCrewWorld, leaderName: string, childName: string, subgroupName: string, position: string) {
    await this.succeed(async () => {
      const child = [...this.children.values()].find((candidate) => candidate.name === childName);
      if (!child) throw new Error(`No enrolled child named ${childName}`);
      await this.service.assignParticipant(this.actor(leaderName).token, this.subgroup(subgroupName).id, child.id, position);
    });
  },
);

When(
  '{string} schedules a practice for {string} on {string} from {string} to {string} at {string}',
  async function (
    this: AllCrewWorld,
    name: string,
    subgroupName: string,
    date: string,
    start: string,
    end: string,
    location: string,
  ) {
    await this.succeed(async () => {
      await this.service.schedulePractice(this.actor(name).token, {
        subgroupId: this.subgroup(subgroupName).id,
        date,
        start,
        end,
        location,
      });
    });
  },
);

Then('{string} includes {string} as {string}', async function (this: AllCrewWorld, subgroupName: string, childName: string, position: string) {
  const subgroup = this.subgroup(subgroupName);
  const leader = this.actor(this.org(subgroup.organizationName).leaderName);
  const loaded = await this.service.getSubgroup(leader.token, subgroup.id);
  const participant = loaded.participants.find((candidate) => candidate.childName === childName);
  assert.ok(participant, `${childName} is not on ${subgroupName}`);
  assert.equal(participant.position, position);
});

Then(
  'the group schedule for {string} includes the {string} {string} on {string} from {string} to {string}',
  async function (this: AllCrewWorld, orgName: string, kindLabel: string, eventName: string, date: string, start: string, end: string) {
    const org = this.org(orgName);
    const schedule = await this.service.getGroupSchedule(this.actor(org.leaderName).token, org.id);
    const event = schedule.events.find((candidate) => candidate.name === eventName);
    assert.ok(event, `${eventName} is not on the group schedule`);
    assert.equal(event.kind, fromLabel(EVENT_LABELS, kindLabel, 'event kind'));
    assert.equal(event.startsAt, `${date}T${start}:00`);
    assert.equal(event.endsAt, `${date}T${end}:00`);
  },
);

Then(
  'the group schedule for {string} includes a practice for {string} on {string} from {string} to {string} at {string}',
  async function (
    this: AllCrewWorld,
    orgName: string,
    subgroupName: string,
    date: string,
    start: string,
    end: string,
    location: string,
  ) {
    const org = this.org(orgName);
    const schedule = await this.service.getGroupSchedule(this.actor(org.leaderName).token, org.id);
    const practice = schedule.practices.find(
      (candidate) =>
        candidate.subgroupName === subgroupName &&
        candidate.startsAt === `${date}T${start}:00` &&
        candidate.endsAt === `${date}T${end}:00` &&
        candidate.location === location,
    );
    assert.ok(practice, `${subgroupName} practice is not on the group schedule`);
  },
);

Then(
  'the group schedule for {string} does not list the practice for {string} as a major event',
  async function (this: AllCrewWorld, orgName: string, subgroupName: string) {
    const org = this.org(orgName);
    const schedule = await this.service.getGroupSchedule(this.actor(org.leaderName).token, org.id);
    assert.equal(
      schedule.events.some((event) => event.name === subgroupName),
      false,
    );
    assert.ok(schedule.practices.some((practice) => practice.subgroupName === subgroupName));
  },
);

When('{string} views the group schedule for {string}', async function (this: AllCrewWorld, name: string, orgName: string) {
  await this.succeed(async () => {
    this.schedule = await this.service.getGroupSchedule(this.actor(name).token, this.org(orgName).id);
  });
});

Then('the group schedule is visible', function (this: AllCrewWorld) {
  const schedule = this.requireSchedule();
  assert.ok(schedule.organizationId);
});

Then('the group schedule includes the {string} {string}', function (this: AllCrewWorld, kindLabel: string, eventName: string) {
  const schedule = this.requireSchedule();
  const event = schedule.events.find((candidate) => candidate.name === eventName);
  assert.ok(event, `${eventName} is not on the group schedule`);
  assert.equal(event.kind, fromLabel(EVENT_LABELS, kindLabel, 'event kind'));
});
