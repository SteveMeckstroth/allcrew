import assert from 'node:assert/strict';
import { DataTable, Then, When } from '@cucumber/cucumber';
import { CHECKLIST_LABELS, fromLabel } from '../support/labels.ts';
import type { AllCrewWorld } from '../support/world.ts';

async function addChecklist(
  world: AllCrewWorld,
  leaderName: string,
  categoryLabel: string,
  title: string,
  ownerType: 'event' | 'subgroup',
  ownerName: string,
  items: string[],
): Promise<void> {
  const owner = ownerType === 'event' ? world.event(ownerName) : world.subgroup(ownerName);
  const checklist = await world.service.addChecklist(world.actor(leaderName).token, {
    ownerType,
    ownerId: owner.id,
    category: fromLabel(CHECKLIST_LABELS, categoryLabel, 'checklist category'),
    title,
    items,
  });
  world.checklists.set(title, { id: checklist.id, title, items: checklist.items.map((item) => ({ id: item.id, label: item.label })) });
}

function itemLabels(table: DataTable): string[] {
  return table.raw().map((row) => (row[0] ?? '').trim()).filter((label) => label.length > 0);
}

When(
  '{string} adds a {string} checklist {string} to event {string} with items:',
  async function (this: AllCrewWorld, leaderName: string, category: string, title: string, eventName: string, table: DataTable) {
    await this.succeed(() => addChecklist(this, leaderName, category, title, 'event', eventName, itemLabels(table)));
  },
);

When(
  '{string} adds a {string} checklist {string} to routine {string} with items:',
  async function (this: AllCrewWorld, leaderName: string, category: string, title: string, routineName: string, table: DataTable) {
    await this.succeed(() => addChecklist(this, leaderName, category, title, 'subgroup', routineName, itemLabels(table)));
  },
);

When(
  '{string} adds a {string} checklist {string} to sub-group {string} with items:',
  async function (this: AllCrewWorld, leaderName: string, category: string, title: string, subgroupName: string, table: DataTable) {
    await this.succeed(() => addChecklist(this, leaderName, category, title, 'subgroup', subgroupName, itemLabels(table)));
  },
);

async function markItem(world: AllCrewWorld, parentName: string, itemLabel: string, childName: string, title: string, completed: boolean) {
  const checklist = world.checklist(title);
  const item = checklist.items.find((candidate) => candidate.label === itemLabel);
  if (!item) throw new Error(`Checklist ${title} has no item ${itemLabel}`);
  await world.service.setChecklistItem(world.actor(parentName).token, item.id, world.child(parentName, childName).id, completed);
}

When(
  '{string} marks {string} done for {string} on checklist {string}',
  async function (this: AllCrewWorld, parentName: string, itemLabel: string, childName: string, title: string) {
    await this.succeed(() => markItem(this, parentName, itemLabel, childName, title, true));
  },
);

When(
  '{string} marks {string} not done for {string} on checklist {string}',
  async function (this: AllCrewWorld, parentName: string, itemLabel: string, childName: string, title: string) {
    await this.succeed(() => markItem(this, parentName, itemLabel, childName, title, false));
  },
);

Then(
  '{string} has completed {int} of {int} items on checklist {string}',
  async function (this: AllCrewWorld, childName: string, completed: number, total: number, title: string) {
    const child = [...this.children.values()].find((candidate) => candidate.name === childName);
    if (!child) throw new Error(`No child named ${childName}`);
    const viewer = child.parentName ? this.actor(child.parentName) : this.actor(this.org(child.organizationName).leaderName);
    const progress = await this.service.getChecklistProgress(viewer.token, this.checklist(title).id, child.id);
    assert.equal(progress.completed, completed);
    assert.equal(progress.total, total);
  },
);

Then(
  '{string} is still open for {string} on checklist {string}',
  async function (this: AllCrewWorld, itemLabel: string, childName: string, title: string) {
    const child = [...this.children.values()].find((candidate) => candidate.name === childName);
    if (!child) throw new Error(`No child named ${childName}`);
    const viewer = child.parentName ? this.actor(child.parentName) : this.actor(this.org(child.organizationName).leaderName);
    const progress = await this.service.getChecklistProgress(viewer.token, this.checklist(title).id, child.id);
    const item = progress.items.find((candidate) => candidate.label === itemLabel);
    assert.ok(item, `${itemLabel} is not on ${title}`);
    assert.equal(item.completed, false);
  },
);

Then(
  'checklist {string} is a {string} checklist for routine {string}',
  async function (this: AllCrewWorld, title: string, categoryLabel: string, routineName: string) {
    await assertChecklistOwner(this, title, categoryLabel, 'subgroup', routineName);
  },
);

Then(
  'checklist {string} is a {string} checklist for event {string}',
  async function (this: AllCrewWorld, title: string, categoryLabel: string, eventName: string) {
    await assertChecklistOwner(this, title, categoryLabel, 'event', eventName);
  },
);

Then(
  'checklist {string} is a {string} checklist for sub-group {string}',
  async function (this: AllCrewWorld, title: string, categoryLabel: string, subgroupName: string) {
    await assertChecklistOwner(this, title, categoryLabel, 'subgroup', subgroupName);
  },
);

async function assertChecklistOwner(
  world: AllCrewWorld,
  title: string,
  categoryLabel: string,
  ownerType: 'event' | 'subgroup',
  ownerName: string,
): Promise<void> {
  const owner = ownerType === 'event' ? world.event(ownerName) : world.subgroup(ownerName);
  const leader = world.actor(world.org(owner.organizationName).leaderName);
  const checklist = await world.service.getChecklist(leader.token, world.checklist(title).id);
  assert.equal(checklist.category, fromLabel(CHECKLIST_LABELS, categoryLabel, 'checklist category'));
  assert.equal(checklist.ownerType, ownerType);
  assert.equal(checklist.ownerName, ownerName);
}
