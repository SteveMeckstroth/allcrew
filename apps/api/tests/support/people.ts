import { addDays } from '../../src/domain/time.ts';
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
  await ensureRosterChild(world, orgName, childName, birthDate);
  await linkParentToChild(world, parentName, childName, orgName);
}

export function rememberChild(
  world: AllCrewWorld,
  child: { id: string; name: string },
  organizationName: string,
  parentName: string | null,
): void {
  const state = {
    id: child.id,
    name: child.name,
    parentName: parentName ?? '',
    organizationName,
  };
  world.children.set(`${organizationName}/${child.name}`, state);
  if (parentName) world.children.set(`${parentName}/${child.name}`, { ...state, parentName });
}

export async function ensureRosterChild(
  world: AllCrewWorld,
  orgName: string,
  childName: string,
  birthDate = birthDateFor(childName),
): Promise<{ id: string; name: string }> {
  const existing = [...world.children.values()].find(
    (child) => child.name === childName && child.organizationName === orgName,
  );
  if (existing) return { id: existing.id, name: existing.name };
  const org = world.org(orgName);
  const leader = world.actor(org.leaderName);
  const createdAt = await world.service.organizationCreatedAt(leader.token, org.id);
  const access = await world.service.organizationAccess(leader.token, org.id);
  const saved = world.clock;
  if (!access.setupWindowOpen && !access.rosterUnlocked && access.rosterCount >= access.sandboxChildCap) {
    world.clock = createdAt;
  }
  try {
    const child = await world.service.addRosterChild(leader.token, {
      organizationId: org.id,
      name: childName,
      birthDate,
    });
    rememberChild(world, child, orgName, null);
    return child;
  } finally {
    world.clock = saved;
  }
}

export async function linkParentToChild(
  world: AllCrewWorld,
  parentName: string,
  childName: string,
  orgName: string,
): Promise<void> {
  if (!world.actors.has(parentName)) {
    if (/coach|leader/i.test(parentName)) await ensureCoach(world, parentName);
    else await ensureParent(world, parentName);
  }
  const child = await ensureRosterChild(world, orgName, childName);
  const org = world.org(orgName);
  const leader = world.actor(org.leaderName);
  const invite = await world.service.generateFamilyInvite(leader.token, org.id, child.id);
  world.familyInvites.push({ code: invite.code, childName, organizationName: orgName, redeemedBy: null });
  world.lastFamilyCode = invite.code;
  const parent = world.actor(parentName);
  const redeemed = await world.service.redeemInvite(parent.token, invite.code);
  const stored = world.familyInvites.find((item) => item.code === invite.code);
  if (stored) stored.redeemedBy = parentName;
  rememberChild(world, { id: child.id, name: childName }, orgName, parentName);
  void redeemed;
}

export async function ensureLeader(world: AllCrewWorld, name: string, orgName: string): Promise<void> {
  if (!world.actors.has(name)) {
    if (/coach|leader/i.test(name)) await ensureCoach(world, name);
    else await ensureParent(world, name);
  }
  const actor = world.actors.get(name);
  if (actor && !actor.token) {
    const session = await world.service.login({ email: actor.email, password: PASSWORD });
    actor.token = session.token;
    actor.userId = session.user.id;
  }
  if (!world.orgs.has(orgName)) {
    const saved = world.clock;
    if (world.closedSetup.has(orgName)) {
      world.setDate(addDays(`${saved.slice(0, 10)}T00:00:00`, -20).slice(0, 10));
    }
    try {
      await leadOrganization(world, name, 'Sports Team', orgName);
    } finally {
      world.clock = saved;
    }
    return;
  }
  const org = world.org(orgName);
  const member = world.actor(name);
  if (await world.service.hasMembershipRole(member.token, org.id, 'leader')) return;
  await world.service.addLeader(world.actor(org.leaderName).token, org.id, member.userId);
}

export async function ensureRosterCount(world: AllCrewWorld, orgName: string, count: number): Promise<void> {
  const org = world.org(orgName);
  const leader = world.actor(org.leaderName);
  let roster = await world.service.listRoster(leader.token, org.id);
  if (roster.length >= count) return;
  const createdAt = await world.service.organizationCreatedAt(leader.token, org.id);
  const saved = world.clock;
  const access = await world.service.organizationAccess(leader.token, org.id);
  if (!access.setupWindowOpen && !access.rosterUnlocked) world.clock = createdAt;
  try {
    let next = roster.length;
    while (next < count) {
      next += 1;
      const name = `Roster Child ${next}`;
      const child = await world.service.addRosterChild(leader.token, {
        organizationId: org.id,
        name,
        birthDate: '2014-01-01',
      });
      rememberChild(world, child, orgName, null);
    }
  } finally {
    world.clock = saved;
  }
}

export async function setPayingParentCount(world: AllCrewWorld, orgName: string, count: number): Promise<void> {
  if (!world.orgs.has(orgName)) {
    world.closedSetup.add(orgName);
    await ensureLeader(world, 'Avery Coach', orgName);
  }
  const org = world.org(orgName);
  for (let index = 1; index <= count; index += 1) {
    const name = `Paying Parent ${index} ${orgName}`;
    await ensureParent(world, name);
    const actor = world.actor(name);
    await world.service.grantEntitlement({
      userId: actor.userId,
      source: 'revenuecat',
      endsAt: '2027-12-31T12:00:00',
      status: 'active',
    });
    await world.service.ensureMembership(actor.userId, org.id, 'parent');
  }
  for (let index = count + 1; index < count + 12; index += 1) {
    const name = `Paying Parent ${index} ${orgName}`;
    const actor = world.actors.get(name);
    if (!actor) break;
    await world.service.grantEntitlement({
      userId: actor.userId,
      source: 'revenuecat',
      endsAt: '2000-01-01T00:00:00',
      status: 'expired',
    });
  }
}

export async function joinWithChildren(
  world: AllCrewWorld,
  parentName: string,
  orgName: string,
  childNames: string[],
): Promise<void> {
  await ensureParent(world, parentName);
  for (const childName of childNames) {
    await linkParentToChild(world, parentName, childName, orgName);
  }
}
