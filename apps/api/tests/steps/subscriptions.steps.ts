import assert from 'node:assert/strict';
import { Then, When } from '@cucumber/cucumber';
import type { AllCrewWorld } from '../support/world.ts';

Then('the AllCrew Pro entitlement id is {string}', function (this: AllCrewWorld, entitlementId: string) {
  assert.equal(this.service.offering().entitlementId, entitlementId);
});

Then('the AllCrew Pro monthly price is {string}', function (this: AllCrewWorld, price: string) {
  assert.equal(formatUsd(this.service.offering().monthlyPriceUsd), price);
});

Then('the AllCrew Pro annual price is {string}', function (this: AllCrewWorld, price: string) {
  assert.equal(formatUsd(this.service.offering().annualPriceUsd), price);
});

Then('the AllCrew Pro trial length is {int} days', function (this: AllCrewWorld, days: number) {
  assert.equal(this.service.offering().trialDays, days);
});

Then('both actions succeed', function (this: AllCrewWorld) {
  assert.equal(this.lastError, null);
  assert.ok(this.completedActions >= 2);
});

Then('{string} does not need the {string} entitlement', async function (this: AllCrewWorld, name: string, entitlementId: string) {
  assert.equal(entitlementId, 'pro');
  const actor = this.actor(name);
  assert.equal(actor.role, 'coach');
  assert.equal(await this.service.hasProEntitlement(actor.token), false);
});

When('{string} starts the 7-day AllCrew Pro trial', async function (this: AllCrewWorld, name: string) {
  await this.succeed(() => this.service.startTrial(this.actor(name).token));
});

Then('{string} has the {string} entitlement', async function (this: AllCrewWorld, name: string, entitlementId: string) {
  assert.equal(entitlementId, 'pro');
  assert.equal(await this.service.hasProEntitlement(this.actor(name).token), true);
});

Then('{string} does not have the {string} entitlement', async function (this: AllCrewWorld, name: string, entitlementId: string) {
  assert.equal(entitlementId, 'pro');
  assert.equal(await this.service.hasProEntitlement(this.actor(name).token), false);
});

function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
