import { World, type IWorldOptions } from '@cucumber/cucumber';
import { createSequence, createSequentialInviteCodes } from '../../src/domain/deps.ts';
import { DomainError } from '../../src/domain/errors.ts';
import { MemoryStore } from '../../src/domain/memory-store.ts';
import { AllCrewService } from '../../src/domain/service.ts';
import type { ChecklistCategory, GroupSchedule, OrganizationType, Role, TimelineEntry } from '../../src/domain/types.ts';

export interface Actor {
  name: string;
  userId: string;
  email: string;
  token: string | null;
  role: Role;
}

export interface OrgState {
  id: string;
  name: string;
  type: OrganizationType;
  inviteCode: string;
  leaderName: string;
}

export interface ChildState {
  id: string;
  name: string;
  parentName: string;
  organizationName: string;
}

export interface NamedRef {
  id: string;
  name: string;
  organizationName: string;
}

export interface ChecklistState {
  id: string;
  title: string;
  items: { id: string; label: string }[];
}

export interface MarketplaceClient {
  clientId: string;
  redirectUri: string;
  userName: string | null;
  verifier: string;
  code: string | null;
  refreshToken: string | null;
}

export interface McpCall {
  status: number;
  headers: Headers;
  body: unknown;
}

export interface McpToolListing {
  name: string;
  description: string;
  annotations: { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean };
}

export interface SlotState {
  id: string;
  organizationName: string;
  roomName: string;
  date: string;
  start: string;
  end: string;
}

export class AllCrewWorld extends World {
  clock = '2026-05-01T12:00:00';
  service!: AllCrewService;
  actors = new Map<string, Actor>();
  orgs = new Map<string, OrgState>();
  children = new Map<string, ChildState>();
  subgroups = new Map<string, NamedRef>();
  events = new Map<string, NamedRef>();
  checklists = new Map<string, ChecklistState>();
  slots = new Map<string, SlotState>();
  currentSlotId: string | null = null;
  bookedSlotIds: string[] = [];
  schedule: GroupSchedule | null = null;
  timeline: TimelineEntry[] | null = null;
  companions = new Map<string, string>();
  companionTimeline: TimelineEntry[] | null = null;
  companionConflicts: TimelineEntry[] | null = null;
  companionChecklist: { category: ChecklistCategory; items: { label: string; packed: boolean }[] } | null = null;
  openSlots: { date: string; start: string; end: string; roomName: string; coachName: string }[] | null = null;
  marketplace = new Map<string, MarketplaceClient>();
  mcpCall: McpCall | null = null;
  mcpTools: McpToolListing[] | null = null;
  previousAccessToken: string | null = null;
  lastError: DomainError | null = null;
  completedActions = 0;
  stepKind: 'Context' | 'Action' | 'Outcome' | 'Unknown' = 'Unknown';
  deviceTokens = new Map<string, Map<string, string>>();
  familyInvites: { code: string; childName: string; organizationName: string; redeemedBy: string | null }[] = [];
  leaderInvites: { code: string; organizationName: string; redeemedBy: string | null }[] = [];
  lastFamilyCode: string | null = null;
  lastLeaderCode: string | null = null;
  closedSetup = new Set<string>();
  listedOrganizations: string[] | null = null;
  listedRoster: string[] | null = null;
  listedChildren: { name: string; organizationName: string }[] | null = null;
  listedEvents: { name: string; kind: string }[] | null = null;
  listedSubgroups: string[] | null = null;
  listedChecklists: string[] | null = null;

  constructor(options: IWorldOptions) {
    super(options);
    this.reset();
  }

  reset(): void {
    this.clock = '2026-05-01T12:00:00';
    this.service = new AllCrewService(new MemoryStore(), {
      now: () => this.clock,
      newId: createSequence('id'),
      newInviteCode: createSequentialInviteCodes(),
      newToken: createSequence('token'),
    });
    this.actors = new Map();
    this.orgs = new Map();
    this.children = new Map();
    this.subgroups = new Map();
    this.events = new Map();
    this.checklists = new Map();
    this.slots = new Map();
    this.currentSlotId = null;
    this.bookedSlotIds = [];
    this.schedule = null;
    this.timeline = null;
    this.companions = new Map();
    this.companionTimeline = null;
    this.companionConflicts = null;
    this.companionChecklist = null;
    this.openSlots = null;
    this.marketplace = new Map();
    this.mcpCall = null;
    this.mcpTools = null;
    this.previousAccessToken = null;
    this.lastError = null;
    this.completedActions = 0;
    this.stepKind = 'Unknown';
    this.deviceTokens = new Map();
    this.familyInvites = [];
    this.leaderInvites = [];
    this.lastFamilyCode = null;
    this.lastLeaderCode = null;
    this.closedSetup = new Set();
    this.listedOrganizations = null;
    this.listedRoster = null;
    this.listedChildren = null;
    this.listedEvents = null;
    this.listedSubgroups = null;
    this.listedChecklists = null;
  }

  setDate(date: string): void {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Bad date ${date}`);
    this.clock = `${date}T12:00:00`;
  }

  setTime(value: string): void {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) throw new Error(`Bad time ${value}`);
    this.clock = value;
  }

  marketplaceClient(name: string): MarketplaceClient {
    const client = this.marketplace.get(name);
    if (!client) throw new Error(`No marketplace client named ${name}`);
    return client;
  }

  async succeed(action: () => Promise<unknown>): Promise<void> {
    this.lastError = null;
    await action();
    this.completedActions += 1;
  }

  async attempt(action: () => Promise<unknown>): Promise<void> {
    this.lastError = null;
    try {
      await action();
      this.completedActions += 1;
    } catch (error) {
      if (error instanceof DomainError) {
        this.lastError = error;
        return;
      }
      throw error;
    }
  }

  actor(name: string): Actor & { token: string } {
    const actor = this.actors.get(name);
    if (!actor?.token) throw new Error(`No signed-in person named ${name}`);
    return { ...actor, token: actor.token };
  }

  org(name: string): OrgState {
    const org = this.orgs.get(name);
    if (!org) throw new Error(`No organization named ${name}`);
    return org;
  }

  child(parentName: string, childName: string): ChildState {
    const child = this.children.get(`${parentName}/${childName}`);
    if (!child) throw new Error(`No child ${childName} for ${parentName}`);
    return child;
  }

  subgroup(name: string): NamedRef {
    const subgroup = this.subgroups.get(name);
    if (!subgroup) throw new Error(`No sub-group named ${name}`);
    return subgroup;
  }

  event(name: string): NamedRef {
    const event = this.events.get(name);
    if (!event) throw new Error(`No event named ${name}`);
    return event;
  }

  checklist(title: string): ChecklistState {
    const checklist = this.checklists.get(title);
    if (!checklist) throw new Error(`No checklist named ${title}`);
    return checklist;
  }

  slotByTime(start: string, end: string, roomName: string): SlotState {
    const matches = [...this.slots.values()].filter(
      (slot) => slot.start === start && slot.end === end && slot.roomName === roomName,
    );
    if (matches.length !== 1) {
      throw new Error(`Expected one private session ${start}-${end} in ${roomName}, found ${matches.length}`);
    }
    const match = matches[0];
    if (!match) throw new Error('Private session lookup failed');
    return match;
  }

  currentSlot(): SlotState {
    if (!this.currentSlotId) throw new Error('No private session is in progress');
    const slot = this.slots.get(this.currentSlotId);
    if (!slot) throw new Error('The current private session is missing');
    return slot;
  }

  requireSchedule(): GroupSchedule {
    if (!this.schedule) throw new Error('The group schedule has not been opened');
    return this.schedule;
  }

  requireTimeline(): TimelineEntry[] {
    if (!this.timeline) throw new Error('The family timeline has not been opened');
    return this.timeline;
  }

  companionKey(name: string, clientName: string): string {
    return `${name}/${clientName}`;
  }

  companionToken(name: string, clientName: string): string {
    const token = this.companions.get(this.companionKey(name, clientName));
    if (!token) throw new Error(`No ${clientName} companion for ${name}`);
    return token;
  }

  requireCompanionTimeline(): TimelineEntry[] {
    if (!this.companionTimeline) throw new Error('The companion timeline has not been opened');
    return this.companionTimeline;
  }

  requireCompanionConflicts(): TimelineEntry[] {
    if (!this.companionConflicts) throw new Error('The companion has not checked conflicts');
    return this.companionConflicts;
  }

  requireOpenSlots(): { date: string; start: string; end: string; roomName: string; coachName: string }[] {
    if (!this.openSlots) throw new Error('Open private sessions have not been listed');
    return this.openSlots;
  }
}
