import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { allcrew } from '@/src/api/allcrew';
import { ApiError, explain, revokedSessionMessage, shouldSignOut } from '@/src/api/errors';
import type {
  ChecklistCategory,
  ChecklistOwnerType,
  ChecklistProgress,
  ChildView,
  EventKind,
  GroupSchedule,
  InviteView,
  MemberOrganization,
  OrganizationType,
  OrganizationView,
  PrivateSessionView,
  SubgroupKind,
  SubgroupView,
  TimelineEntry,
} from '@/src/api/types';
import { useAuth } from '@/src/context/AuthContext';
import { emptyDirectory, type Directory, type StoredChecklist } from '@/src/model/directory';
import { loadCrew, saveCrew, withProgress, type ProgressMap, type TimelineBlock } from '@/src/storage/crew';

interface CrewContextValue {
  ready: boolean;
  refreshing: boolean;
  refreshError: string | null;
  pro: boolean;
  timeline: TimelineEntry[];
  timelineBlock: TimelineBlock | null;
  schedules: Record<string, GroupSchedule>;
  sessions: Record<string, PrivateSessionView[]>;
  progress: ProgressMap;
  myOrgs: MemberOrganization[];
  roster: ChildView[];
  linkedChildren: ChildView[];
  mySubgroups: SubgroupView[];
  myChecklists: StoredChecklist[];
  refresh: () => Promise<void>;
  createOrganization: (input: { name: string; type: OrganizationType }) => Promise<OrganizationView>;
  redeemInvite: (code: string) => Promise<void>;
  addRosterChild: (input: { organizationId: string; name: string; birthDate: string }) => Promise<void>;
  createFamilyInvite: (organizationId: string, childId: string) => Promise<InviteView>;
  createLeaderInvite: (organizationId: string) => Promise<InviteView>;
  scheduleEvent: (input: {
    organizationId: string;
    name: string;
    kind: EventKind;
    date: string;
    start: string;
    end: string;
    location: string;
  }) => Promise<void>;
  createSubgroup: (input: { organizationId: string; name: string; kind: SubgroupKind }) => Promise<void>;
  assignChild: (input: { subgroupId: string; childId: string; position: string }) => Promise<void>;
  schedulePractice: (input: {
    subgroupId: string;
    date: string;
    start: string;
    end: string;
    location: string;
  }) => Promise<void>;
  addChecklist: (input: {
    organizationId: string;
    ownerType: ChecklistOwnerType;
    ownerId: string;
    category: ChecklistCategory;
    title: string;
    items: string[];
  }) => Promise<void>;
  toggleChecklistItem: (checklistId: string, itemId: string, childId: string, completed: boolean) => Promise<void>;
  postPrivateSession: (input: {
    organizationId: string;
    date: string;
    start: string;
    end: string;
    roomName: string;
  }) => Promise<void>;
  bookPrivateSession: (sessionId: string, childId: string, driverName: string) => Promise<PrivateSessionView>;
  startTrial: () => Promise<{ active: boolean }>;
}

const CrewContext = createContext<CrewContextValue | null>(null);

export function CrewProvider({ children }: { children: ReactNode }) {
  const { token, user, signOut } = useAuth();
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [directory, setDirectory] = useState<Directory>(emptyDirectory);
  const [schedules, setSchedules] = useState<Record<string, GroupSchedule>>({});
  const [sessions, setSessions] = useState<Record<string, PrivateSessionView[]>>({});
  const [progress, setProgress] = useState<ProgressMap>({});
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [timelineBlock, setTimelineBlock] = useState<TimelineBlock | null>(null);
  const [pro, setPro] = useState(false);

  const directoryRef = useRef(directory);
  const progressRef = useRef(progress);
  const tokenRef = useRef(token);
  const generation = useRef(0);
  const snapshotRef = useRef({ schedules, sessions, timeline, timelineBlock, pro });
  directoryRef.current = directory;
  progressRef.current = progress;
  tokenRef.current = token;
  snapshotRef.current = { schedules, sessions, timeline, timelineBlock, pro };

  const persist = useCallback(() => {
    void saveCrew({
      version: 1,
      directory: directoryRef.current,
      progress: progressRef.current,
      schedules: snapshotRef.current.schedules,
      sessions: snapshotRef.current.sessions,
      timeline: snapshotRef.current.timeline,
      timelineBlock: snapshotRef.current.timelineBlock,
      pro: snapshotRef.current.pro,
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadCrew().then((saved) => {
      if (cancelled) return;
      directoryRef.current = saved.directory;
      progressRef.current = saved.progress;
      setDirectory(saved.directory);
      setSchedules(saved.schedules);
      setSessions(saved.sessions);
      setProgress(saved.progress);
      setTimeline(saved.timeline);
      setTimelineBlock(saved.timelineBlock);
      setPro(saved.pro);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const handle = setTimeout(persist, 200);
    return () => clearTimeout(handle);
  }, [ready, directory, schedules, sessions, progress, timeline, timelineBlock, pro, persist]);

  const commitDirectory = useCallback((next: Directory) => {
    directoryRef.current = next;
    setDirectory(next);
    persist();
  }, [persist]);

  const commitProgress = useCallback((next: ProgressMap) => {
    progressRef.current = next;
    setProgress(next);
    persist();
  }, [persist]);

  const failSession = useCallback(
    async (error: unknown) => {
      await signOut(revokedSessionMessage(error));
    },
    [signOut],
  );

  const guard = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T> => {
      try {
        return await action();
      } catch (error) {
        if (shouldSignOut(error)) await failSession(error);
        throw error;
      }
    },
    [failSession],
  );

  const requireSession = useCallback(() => {
    if (!token || !user) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in is required');
    return { token, user };
  }, [token, user]);

  const refresh = useCallback(async () => {
    if (!token || !user) return;
    const gen = ++generation.current;
    const activeToken = token;
    setRefreshing(true);
    const problems: string[] = [];
    try {
      try {
        const entitlement = await allcrew.entitlements(activeToken);
        if (generation.current === gen) setPro(entitlement.active);
      } catch (error) {
        if (shouldSignOut(error)) {
          await failSession(error);
          return;
        }
        problems.push(explain(error));
      }

      const { organizations } = await allcrew.listOrganizations(activeToken);
      const { children: linked } = await allcrew.listChildren(activeToken);
      if (generation.current !== gen || tokenRef.current !== activeToken) return;

      const rosterLists = await Promise.all(organizations.map((org) => allcrew.listRoster(activeToken, org.id)));
      const subgroupLists = await Promise.all(organizations.map((org) => allcrew.listSubgroups(activeToken, org.id)));
      const eventLists = await Promise.all(organizations.map((org) => allcrew.listEvents(activeToken, org.id)));
      const practiceLists = await Promise.all(organizations.map((org) => allcrew.schedule(activeToken, org.id)));
      const sessionLists = await Promise.all(organizations.map((org) => allcrew.privateSessions(activeToken, org.id)));
      if (generation.current !== gen || tokenRef.current !== activeToken) return;

      const roster = rosterLists.flatMap((list) => list.children);
      const subgroups = subgroupLists.flatMap((list) => list.subgroups);
      const nextSchedules: Record<string, GroupSchedule> = {};
      organizations.forEach((org, index) => {
        nextSchedules[org.id] = {
          organizationId: org.id,
          events: eventLists[index]?.events ?? [],
          practices: practiceLists[index]?.practices ?? [],
        };
      });

      const checklistJobs: Promise<StoredChecklist[]>[] = [];
      organizations.forEach((org, index) => {
        for (const event of eventLists[index]?.events ?? []) {
          checklistJobs.push(
            allcrew.listEventChecklists(activeToken, event.id).then((result) =>
              result.checklists.map((checklist) => ({ ...checklist, organizationId: org.id })),
            ),
          );
        }
      });
      for (const subgroup of subgroups) {
        checklistJobs.push(
          allcrew.listSubgroupChecklists(activeToken, subgroup.id).then((result) =>
            result.checklists.map((checklist) => ({ ...checklist, organizationId: subgroup.organizationId })),
          ),
        );
      }
      const checklists = (await Promise.all(checklistJobs)).flat();
      const progressLists = await Promise.all(
        checklists.map((checklist) => allcrew.listChecklistChildren(activeToken, checklist.id)),
      );
      if (generation.current !== gen || tokenRef.current !== activeToken) return;

      let nextProgress: ProgressMap = {};
      progressLists.forEach((list, index) => {
        const checklist = checklists[index];
        if (!checklist) return;
        for (const item of list.progress) nextProgress = withProgress(nextProgress, item);
      });

      commitDirectory({
        organizations,
        roster,
        children: linked,
        subgroups,
        checklists,
      });
      setSchedules(nextSchedules);
      setSessions(
        Object.fromEntries(organizations.map((org, index) => [org.id, sessionLists[index]?.sessions ?? []])),
      );
      commitProgress(nextProgress);

      const seesFamily = user.role === 'parent' || linked.length > 0 || organizations.some((org) => org.roles.includes('parent'));
      if (seesFamily) {
        try {
          const result = await allcrew.timeline(activeToken);
          if (generation.current !== gen) return;
          setTimeline(result.entries);
          setTimelineBlock(null);
        } catch (error) {
          if (shouldSignOut(error)) throw error;
          if (error instanceof ApiError && error.code === 'FREE_TIER_FAMILY_TIMELINE') {
            setTimeline([]);
            setTimelineBlock({ code: error.code, message: error.message });
          } else {
            problems.push(explain(error));
          }
        }
      } else {
        setTimeline([]);
        setTimelineBlock(null);
      }

      setRefreshError(problems[0] ?? null);
    } catch (error) {
      if (shouldSignOut(error)) await failSession(error);
      else if (generation.current === gen) setRefreshError(explain(error));
    } finally {
      if (generation.current === gen) setRefreshing(false);
    }
  }, [commitDirectory, commitProgress, failSession, token, user]);

  const createOrganization = useCallback(
    async (input: { name: string; type: OrganizationType }) => {
      const session = requireSession();
      return guard(async () => {
        const { organization } = await allcrew.createOrganization(session.token, input);
        await refresh();
        return organization;
      });
    },
    [guard, refresh, requireSession],
  );

  const redeemInvite = useCallback(
    async (code: string) => {
      const session = requireSession();
      await guard(async () => {
        await allcrew.redeemInvite(session.token, code.trim().toUpperCase());
        await refresh();
      });
    },
    [guard, refresh, requireSession],
  );

  const addRosterChild = useCallback(
    async (input: { organizationId: string; name: string; birthDate: string }) => {
      const session = requireSession();
      await guard(async () => {
        await allcrew.addRosterChild(session.token, input.organizationId, {
          name: input.name,
          birthDate: input.birthDate,
        });
        await refresh();
      });
    },
    [guard, refresh, requireSession],
  );

  const createFamilyInvite = useCallback(
    async (organizationId: string, childId: string) => {
      const session = requireSession();
      return guard(() => allcrew.createFamilyInvite(session.token, organizationId, childId).then((result) => result.invite));
    },
    [guard, requireSession],
  );

  const createLeaderInvite = useCallback(
    async (organizationId: string) => {
      const session = requireSession();
      return guard(() => allcrew.createLeaderInvite(session.token, organizationId).then((result) => result.invite));
    },
    [guard, requireSession],
  );

  const scheduleEvent = useCallback(
    async (input: {
      organizationId: string;
      name: string;
      kind: EventKind;
      date: string;
      start: string;
      end: string;
      location: string;
    }) => {
      const session = requireSession();
      await guard(async () => {
        await allcrew.scheduleEvent(session.token, input);
        await refresh();
      });
    },
    [guard, refresh, requireSession],
  );

  const createSubgroup = useCallback(
    async (input: { organizationId: string; name: string; kind: SubgroupKind }) => {
      const session = requireSession();
      await guard(async () => {
        await allcrew.createSubgroup(session.token, input);
        await refresh();
      });
    },
    [guard, refresh, requireSession],
  );

  const assignChild = useCallback(
    async (input: { subgroupId: string; childId: string; position: string }) => {
      const session = requireSession();
      await guard(async () => {
        await allcrew.assignParticipant(session.token, input.subgroupId, input.childId.trim(), input.position.trim());
        await refresh();
      });
    },
    [guard, refresh, requireSession],
  );

  const schedulePractice = useCallback(
    async (input: { subgroupId: string; date: string; start: string; end: string; location: string }) => {
      const session = requireSession();
      await guard(async () => {
        await allcrew.schedulePractice(session.token, input.subgroupId, input);
        await refresh();
      });
    },
    [guard, refresh, requireSession],
  );

  const addChecklist = useCallback(
    async (input: {
      organizationId: string;
      ownerType: ChecklistOwnerType;
      ownerId: string;
      category: ChecklistCategory;
      title: string;
      items: string[];
    }) => {
      const session = requireSession();
      await guard(async () => {
        await allcrew.addChecklist(session.token, input);
        await refresh();
      });
    },
    [guard, refresh, requireSession],
  );

  const toggleChecklistItem = useCallback(
    async (checklistId: string, itemId: string, childId: string, completed: boolean) => {
      const session = requireSession();
      const previous = progressRef.current;
      const current = previous[checklistId]?.[childId];
      if (current) {
        const optimistic: ChecklistProgress = {
          ...current,
          items: current.items.map((item) => (item.id === itemId ? { ...item, completed } : item)),
          completed: current.items.reduce(
            (count, item) => count + ((item.id === itemId ? completed : item.completed) ? 1 : 0),
            0,
          ),
        };
        commitProgress(withProgress(previous, optimistic));
      }
      try {
        await allcrew.setChecklistItem(session.token, itemId, childId, completed);
        const progressResult = await allcrew.checklistProgress(session.token, checklistId, childId);
        commitProgress(withProgress(progressRef.current, progressResult));
      } catch (error) {
        commitProgress(previous);
        if (shouldSignOut(error)) await failSession(error);
        throw error;
      }
    },
    [commitProgress, failSession, requireSession],
  );

  const postPrivateSession = useCallback(
    async (input: { organizationId: string; date: string; start: string; end: string; roomName: string }) => {
      const session = requireSession();
      await guard(async () => {
        await allcrew.postPrivateSession(session.token, input);
        await refresh();
      });
    },
    [guard, refresh, requireSession],
  );

  const bookPrivateSession = useCallback(
    async (sessionId: string, childId: string, driverName: string) => {
      const session = requireSession();
      return guard(async () => {
        const { session: booked } = await allcrew.bookPrivateSession(session.token, sessionId, childId, driverName.trim());
        await refresh();
        return booked;
      });
    },
    [guard, refresh, requireSession],
  );

  const startTrial = useCallback(async () => {
    const session = requireSession();
    return guard(async () => {
      const entitlement = await allcrew.startTrial(session.token);
      setPro(entitlement.active);
      await refresh();
      return { active: entitlement.active };
    });
  }, [guard, refresh, requireSession]);

  const value = useMemo<CrewContextValue>(
    () => ({
      ready,
      refreshing,
      refreshError,
      pro,
      timeline,
      timelineBlock,
      schedules,
      sessions,
      progress,
      myOrgs: directory.organizations,
      roster: directory.roster,
      linkedChildren: directory.children,
      mySubgroups: directory.subgroups,
      myChecklists: directory.checklists,
      refresh,
      createOrganization,
      redeemInvite,
      addRosterChild,
      createFamilyInvite,
      createLeaderInvite,
      scheduleEvent,
      createSubgroup,
      assignChild,
      schedulePractice,
      addChecklist,
      toggleChecklistItem,
      postPrivateSession,
      bookPrivateSession,
      startTrial,
    }),
    [
      ready,
      refreshing,
      refreshError,
      pro,
      timeline,
      timelineBlock,
      schedules,
      sessions,
      progress,
      directory,
      refresh,
      createOrganization,
      redeemInvite,
      addRosterChild,
      createFamilyInvite,
      createLeaderInvite,
      scheduleEvent,
      createSubgroup,
      assignChild,
      schedulePractice,
      addChecklist,
      toggleChecklistItem,
      postPrivateSession,
      bookPrivateSession,
      startTrial,
    ],
  );

  return <CrewContext.Provider value={value}>{children}</CrewContext.Provider>;
}

export function useCrew(): CrewContextValue {
  const value = useContext(CrewContext);
  if (!value) throw new Error('useCrew must be used within CrewProvider');
  return value;
}
