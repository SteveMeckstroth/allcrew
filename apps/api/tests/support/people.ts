import type { AllCrewWorld } from './world.ts';
import { fromLabel, ORGANIZATION_LABELS } from './labels.ts';

const PASSWORD = 'correct-horse';

export function emailFor(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug}@allcrew.test`;
}

export function birthDateFor(name: string): string {
  if (name === 'Sam') return '2016-04-02';
  if (name === 'Riley') return '2018-01-15';
  return '2015-06-01';
}

export async function ensureCoach(world: AllCrewWorld, name: string): Promise<void> {
  const existing = world.actors.get(name);
  if (existing) {
    if (existing.role !== 'coach' || !existing.token) throw new Error(`${name} is not a signed-in coach/leader`);
    return;
  }
  const email = emailFor(name);
  const user = await world.service.signup({ name, email, password: PASSWORD, role: 'coach' });
  const session = await world.service.login({ email, password: PASSWORD });
  world.actors.set(name, { name, userId: user.id, email, token: session.token, role: 'coach' });
}

export async function ensureParent(world: AllCrewWorld, name: string): Promise<void> {
  const existing = world.actors.get(name);
  if (existing) {
    if (existing.role !== 'parent' || !existing.token) throw new Error(`${name} is not a signed-in parent`);
    return;
  }
  const email = emailFor(name);
  const user = await world.service.signup({ name, email, password: PASSWORD, role: 'parent' });
  const session = await world.service.login({ email, password: PASSWORD });
  world.actors.set(name, { name, userId: user.id, email, token: session.token, role: 'parent' });
}

export async function grantPro(world: AllCrewWorld, name: string, endsAt = '2027-12-31T12:00:00'): Promise<void> {
  await ensureParent(world, name);
  const actor = world.actor(name);
  await world.service.applyPurchasedEntitlement({ userId: actor.userId, entitlementId: 'pro', endsAt });
}

export async function leadOrganization(world: AllCrewWorld, name: string, typeLabel: string, orgName: string): Promise<void> {
  await ensureCoach(world, name);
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

export async function addCoachToOrganization(world: AllCrewWorld, name: string, orgName: string): Promise<void> {
  const org = world.org(orgName);
  const leader = world.actor(org.leaderName);
  await ensureCoach(world, name);
  const coach = world.actor(name);
  if (coach.userId === leader.userId) return;
  await world.service.addLeader(leader.token, org.id, coach.userId);
}

export async function joinOrganization(world: AllCrewWorld, parentName: string, orgName: string): Promise<void> {
  const parent = world.actor(parentName);
  const org = world.org(orgName);
  await world.service.joinOrganization(parent.token, org.inviteCode);
}

export async function linkChild(
  world: AllCrewWorld,
  parentName: string,
  childName: string,
  birthDate: string,
  orgName: string,
): Promise<void> {
  const parent = world.actor(parentName);
  const org = world.org(orgName);
  const child = await world.service.linkChild(parent.token, {
    organizationId: org.id,
    name: childName,
    birthDate,
  });
  world.children.set(`${parentName}/${childName}`, {
    id: child.id,
    name: childName,
    parentName,
    organizationName: orgName,
  });
}

export async function joinWithChildren(
  world: AllCrewWorld,
  parentName: string,
  orgName: string,
  childNames: string[],
): Promise<void> {
  await ensureParent(world, parentName);
  await joinOrganization(world, parentName, orgName);
  for (const childName of childNames) {
    await linkChild(world, parentName, childName, birthDateFor(childName), orgName);
  }
}
