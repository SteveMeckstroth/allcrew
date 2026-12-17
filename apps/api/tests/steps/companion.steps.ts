import assert from 'node:assert/strict';
import { DataTable, Given, Then, When } from '@cucumber/cucumber';
import type { TimelineEntry } from '../../src/domain/types.ts';
import { CHECKLIST_LABELS, EVENT_LABELS, fromLabel } from '../support/labels.ts';
import { joinWithChildren } from '../support/people.ts';
import type { AllCrewWorld, ChildState } from '../support/world.ts';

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
  const matches = [...world.children.values()].filter((child) => child.name === childName);
  if (matches.length !== 1) throw new Error(`Expected one child named ${childName}, found ${matches.length}`);
  const match = matches[0];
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
