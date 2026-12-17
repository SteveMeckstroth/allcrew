import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import type { AllCrewWorld } from '../support/world.ts';

async function postSession(
  world: AllCrewWorld,
  coachName: string,
  orgName: string,
  date: string,
  start: string,
  end: string,
  roomName: string,
): Promise<void> {
  const session = await world.service.postPrivateSession(world.actor(coachName).token, {
    organizationId: world.org(orgName).id,
    date,
    start,
    end,
    roomName,
  });
  world.slots.set(session.id, { id: session.id, organizationName: orgName, roomName, date, start, end });
  world.currentSlotId = session.id;
}

async function bookSession(world: AllCrewWorld, parentName: string, slotId: string, childName: string, driverName: string): Promise<void> {
  const session = await world.service.bookPrivateSession(
    world.actor(parentName).token,
    slotId,
    world.child(parentName, childName).id,
    driverName,
  );
  world.currentSlotId = session.id;
  world.bookedSlotIds.push(session.id);
}

Given(
  '{string} has an open private session for {string} on {string} from {string} to {string} in {string}',
  async function (this: AllCrewWorld, coachName: string, orgName: string, date: string, start: string, end: string, roomName: string) {
    await this.succeed(() => postSession(this, coachName, orgName, date, start, end, roomName));
  },
);

When(
  '{string} posts an open private session for {string} on {string} from {string} to {string} in {string}',
  async function (this: AllCrewWorld, coachName: string, orgName: string, date: string, start: string, end: string, roomName: string) {
    await this.succeed(() => postSession(this, coachName, orgName, date, start, end, roomName));
  },
);

When(
  '{string} attempts to post an open private session for {string} on {string} from {string} to {string} in {string}',
  async function (this: AllCrewWorld, coachName: string, orgName: string, date: string, start: string, end: string, roomName: string) {
    await this.attempt(() => postSession(this, coachName, orgName, date, start, end, roomName));
  },
);

When(
  '{string} books that session for {string} with driver {string}',
  async function (this: AllCrewWorld, parentName: string, childName: string, driverName: string) {
    await this.succeed(() => bookSession(this, parentName, this.currentSlot().id, childName, driverName));
  },
);

When(
  '{string} attempts to book that session for {string} with driver {string}',
  async function (this: AllCrewWorld, parentName: string, childName: string, driverName: string) {
    await this.attempt(() => bookSession(this, parentName, this.currentSlot().id, childName, driverName));
  },
);

When(
  '{string} books the {string} to {string} session in {string} for {string} with driver {string}',
  async function (this: AllCrewWorld, parentName: string, start: string, end: string, roomName: string, childName: string, driverName: string) {
    await this.succeed(() => bookSession(this, parentName, this.slotByTime(start, end, roomName).id, childName, driverName));
  },
);

When(
  '{string} attempts to book the {string} to {string} session in {string} for {string} with driver {string}',
  async function (this: AllCrewWorld, parentName: string, start: string, end: string, roomName: string, childName: string, driverName: string) {
    await this.attempt(() => bookSession(this, parentName, this.slotByTime(start, end, roomName).id, childName, driverName));
  },
);

Then('the session is booked for {string}', async function (this: AllCrewWorld, childName: string) {
  const session = await this.service.getPrivateSession(this.actor(this.org(this.currentSlot().organizationName).leaderName).token, this.currentSlot().id);
  assert.equal(session.status, 'booked');
  assert.equal(session.booking?.childName, childName);
});

Then('the driver for that session is {string}', async function (this: AllCrewWorld, driverName: string) {
  const org = this.org(this.currentSlot().organizationName);
  const session = await this.service.getPrivateSession(this.actor(org.leaderName).token, this.currentSlot().id);
  assert.equal(session.booking?.driverName, driverName);
});

Then('the session is held in {string} with {string}', async function (this: AllCrewWorld, roomName: string, coachName: string) {
  const org = this.org(this.currentSlot().organizationName);
  const session = await this.service.getPrivateSession(this.actor(org.leaderName).token, this.currentSlot().id);
  assert.equal(session.roomName, roomName);
  assert.equal(session.coachName, coachName);
});

Then('{string} has {int} private sessions in {string}', async function (this: AllCrewWorld, coachName: string, count: number, orgName: string) {
  const sessions = await this.service.listPrivateSessions(this.actor(coachName).token, this.org(orgName).id);
  const mine = sessions.filter((session) => session.coachUserId === this.actor(coachName).userId);
  assert.equal(mine.length, count);
});

Then('both bookings are kept', async function (this: AllCrewWorld) {
  assert.equal(this.lastError, null);
  assert.equal(this.bookedSlotIds.length, 2);
  for (const slotId of this.bookedSlotIds) {
    const slot = this.slots.get(slotId);
    if (!slot) throw new Error('Booked session is missing');
    const session = await this.service.getPrivateSession(this.actor(this.org(slot.organizationName).leaderName).token, slotId);
    assert.equal(session.status, 'booked');
  }
});

Then('both bookings are flagged for an overlapping driver', async function (this: AllCrewWorld) {
  await assertDriverFlags(this, true);
});

Then('neither booking is flagged for an overlapping driver', async function (this: AllCrewWorld) {
  await assertDriverFlags(this, false);
});

async function assertDriverFlags(world: AllCrewWorld, flagged: boolean): Promise<void> {
  assert.equal(world.bookedSlotIds.length, 2);
  for (const slotId of world.bookedSlotIds) {
    const slot = world.slots.get(slotId);
    if (!slot) throw new Error('Booked session is missing');
    const session = await world.service.getPrivateSession(world.actor(world.org(slot.organizationName).leaderName).token, slotId);
    assert.equal(session.booking?.driverOverlap, flagged);
  }
}
