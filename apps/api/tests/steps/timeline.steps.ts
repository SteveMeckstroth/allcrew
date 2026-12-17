import assert from 'node:assert/strict';
import { DataTable, Then, When } from '@cucumber/cucumber';
import type { TimelineEntry } from '../../src/domain/types.ts';
import type { AllCrewWorld } from '../support/world.ts';

When('{string} opens the family timeline', async function (this: AllCrewWorld, name: string) {
  await this.succeed(async () => {
    this.timeline = await this.service.getFamilyTimeline(this.actor(name).token);
  });
});

When('{string} attempts to open the family timeline', async function (this: AllCrewWorld, name: string) {
  await this.attempt(async () => {
    this.timeline = await this.service.getFamilyTimeline(this.actor(name).token);
  });
});

Then('the family timeline is:', function (this: AllCrewWorld, table: DataTable) {
  const actual = this.requireTimeline().map(timelineRow);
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

Then(
  'the timeline flags a child conflict between {string} {string} and {string} {string}',
  function (this: AllCrewWorld, childA: string, titleA: string, childB: string, titleB: string) {
    const left = findEntry(this.requireTimeline(), childA, titleA);
    const right = findEntry(this.requireTimeline(), childB, titleB);
    assert.equal(left.childConflict, true);
    assert.equal(right.childConflict, true);
  },
);

Then(
  'the timeline does not flag a child conflict on {string} for {string}',
  function (this: AllCrewWorld, title: string, childName: string) {
    const matches = this.requireTimeline().filter((entry) => entry.title === title && entry.childName === childName);
    assert.ok(matches.length > 0, `No timeline entry ${title} for ${childName}`);
    assert.ok(matches.every((entry) => entry.childConflict === false));
  },
);

Then('the family timeline includes {string} and {string}', function (this: AllCrewWorld, first: string, second: string) {
  const names = new Set(this.requireTimeline().map((entry) => entry.childName));
  assert.ok(names.has(first));
  assert.ok(names.has(second));
});

Then('the timeline shows driver {string} on both private sessions', function (this: AllCrewWorld, driverName: string) {
  const sessions = privateSessions(this);
  assert.ok(sessions.every((entry) => entry.driverName === driverName));
});

Then('both private sessions are flagged for an overlapping driver', function (this: AllCrewWorld) {
  const sessions = privateSessions(this);
  assert.ok(sessions.every((entry) => entry.driverConflict));
});

Then('neither private session is flagged as a child conflict', function (this: AllCrewWorld) {
  const sessions = privateSessions(this);
  assert.ok(sessions.every((entry) => entry.childConflict === false));
});

function privateSessions(world: AllCrewWorld): TimelineEntry[] {
  const sessions = world.requireTimeline().filter((entry) => entry.kind === 'private_session');
  assert.equal(sessions.length, 2);
  return sessions;
}

function findEntry(entries: TimelineEntry[], childName: string, title: string): TimelineEntry {
  const entry = entries.find((candidate) => candidate.childName === childName && candidate.title === title);
  if (!entry) throw new Error(`No timeline entry ${title} for ${childName}`);
  return entry;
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
