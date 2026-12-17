import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { allcrew } from '@/src/api/allcrew';
import { ApiError, explain, shouldSignOut } from '@/src/api/errors';
import type {
  ChecklistCategory,
  ChecklistOwnerType,
  ChecklistProgress,
  EventKind,
  GroupSchedule,
  OrganizationType,
  OrganizationView,
  PrivateSessionView,
  SubgroupKind,
  TimelineEntry,
} from '@/src/api/types';
import { useAuth } from '@/src/context/AuthContext';
import {
  assignLocal,
  checklistsFor,
  childrenFor,
  emptyDirectory,
  orgsFor,
  rememberPracticeGroups,
  subgroupsFor,
  upsertChecklist,
  upsertChild,
  upsertOrg,
  upsertSubgroup,
  type Directory,
  type MemberOrganization,
  type StoredChecklist,
  type StoredSubgroup,
} from '@/src/model/directory';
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
  myChildren: ReturnType<typeof childrenFor>;
  mySubgroups: StoredSubgroup[];
  myChecklists: StoredChecklist[];
  refresh: () => Promise<void>;
  createOrganization: (input: { name: string; type: OrganizationType }) => Promise<OrganizationView>;
  joinOrganization: (inviteCode: string) => Promise<OrganizationView>;
  linkChild: (input: { organizationId: string; name: string; birthDate: string }) => Promise<void>;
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
  openChecklist: (checklistId: string, childId: string) => Promise<void>;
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

  const guard = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T> => {
      try {
        return await action();
      } catch (error) {
        if (shouldSignOut(error)) await signOut();
        throw error;
      }
    },
    [signOut],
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
          await signOut();
          return;
        }
        problems.push(explain(error));
      }

      const mine = orgsFor(directoryRef.current, user.id);
      const loadedSchedules: { id: string; schedule: GroupSchedule }[] = [];
      const loadedSessions: { id: string; sessions: PrivateSessionView[] }[] = [];
      await Promise.all(
        mine.map(async (org) => {
          try {
            const [schedule, sessionList] = await Promise.all([
              allcrew.schedule(activeToken, org.id),
              allcrew.privateSessions(activeToken, org.id),
            ]);
            loadedSchedules.push({ id: org.id, schedule });
            loadedSessions.push({ id: org.id, sessions: sessionList.sessions });
          } catch (error) {
            if (shouldSignOut(error)) throw error;
            problems.push(explain(error));
          }
        }),
      );

      if (generation.current !== gen || tokenRef.current !== activeToken) return;

      if (loadedSchedules.length > 0) {
        setSchedules((prev) => {
          const next = { ...prev };
          for (const item of loadedSchedules) next[item.id] = item.schedule;
          return next;
        });
        let nextDirectory = directoryRef.current;
        for (const item of loadedSchedules) {
          nextDirectory = rememberPracticeGroups(nextDirectory, item.id, item.schedule.practices);
        }
        commitDirectory(nextDirectory);
      }
      if (loadedSessions.length > 0) {
        setSessions((prev) => {
          const next = { ...prev };
          for (const item of loadedSessions) next[item.id] = item.sessions;
          return next;
        });
      }

      const orgIds = new Set(orgsFor(directoryRef.current, user.id).map((org) => org.id));
      const pairs: { checklistId: string; childId: string }[] = [];
      for (const checklist of directoryRef.current.checklists) {
        if (!orgIds.has(checklist.organizationId)) continue;
        for (const child of directoryRef.current.children) {
          if (child.organizationId !== checklist.organizationId) continue;
          if (user.role === 'parent' && child.parentUserId !== user.id) continue;
          pairs.push({ checklistId: checklist.id, childId: child.id });
        }
      }
      const loadedProgress: ChecklistProgress[] = [];
      await Promise.all(
        pairs.map(async (pair) => {
          try {
            loadedProgress.push(await allcrew.checklistProgress(activeToken, pair.checklistId, pair.childId));
          } catch (error) {
            if (shouldSignOut(error)) throw error;
          }
        }),
      );
      if (generation.current !== gen || tokenRef.current !== activeToken) return;
      if (loadedProgress.length > 0) {
        let next = progressRef.current;
        for (const item of loadedProgress) next = withProgress(next, item);
        commitProgress(next);
      }

      if (user.role === 'parent') {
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
      if (shouldSignOut(error)) await signOut();
      else if (generation.current === gen) setRefreshError(explain(error));
    } finally {
      if (generation.current === gen) setRefreshing(false);
    }
  }, [commitDirectory, commitProgress, signOut, token, user]);

  const createOrganization = useCallback(
    async (input: { name: string; type: OrganizationType }) => {
      const session = requireSession();
      return guard(async () => {
        const { organization } = await allcrew.createOrganization(session.token, input);
        commitDirectory(upsertOrg(directoryRef.current, organization, session.user.id));
        await refresh();
        return organization;
      });
    },
    [commitDirectory, guard, refresh, requireSession],
  );

  const joinOrganization = useCallback(
    async (inviteCode: string) => {
      const session = requireSession();
      return guard(async () => {
        const { organization } = await allcrew.joinOrganization(session.token, inviteCode.trim().toUpperCase());
        commitDirectory(upsertOrg(directoryRef.current, organization, session.user.id));
        await refresh();
        return organization;
      });
    },
    [commitDirectory, guard, refresh, requireSession],
  );

  const linkChild = useCallback(
    async (input: { organizationId: string; name: string; birthDate: string }) => {
      const session = requireSession();
      await guard(async () => {
        const { child } = await allcrew.linkChild(session.token, input);
        commitDirectory(upsertChild(directoryRef.current, child));
        await refresh();
      });
    },
    [commitDirectory, guard, refresh, requireSession],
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
        const { subgroup } = await allcrew.createSubgroup(session.token, input);
        commitDirectory(upsertSubgroup(directoryRef.current, subgroup, true));
        await refresh();
      });
    },
    [commitDirectory, guard, refresh, requireSession],
  );

  const assignChild = useCallback(
    async (input: { subgroupId: string; childId: string; position: string }) => {
      const session = requireSession();
      await guard(async () => {
        await allcrew.assignParticipant(session.token, input.subgroupId, input.childId.trim(), input.position.trim());
        const known = directoryRef.current.children.find((child) => child.id === input.childId.trim());
        const childName = known?.name ?? `Child ${input.childId.trim().slice(0, 8)}`;
        commitDirectory(assignLocal(directoryRef.current, input.subgroupId, input.childId.trim(), childName, input.position.trim()));
      });
    },
    [commitDirectory, guard, requireSession],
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
        const { checklist } = await allcrew.addChecklist(session.token, input);
        commitDirectory(
          upsertChecklist(directoryRef.current, {
            ...checklist,
            organizationId: input.organizationId,
            detailsKnown: true,
          }),
        );
        await refresh();
      });
    },
    [commitDirectory, guard, refresh, requireSession],
  );

  const openChecklist = useCallback(
    async (checklistId: string, childId: string) => {
      const session = requireSession();
      await guard(async () => {
        const child = directoryRef.current.children.find((item) => item.id === childId);
        if (!child) throw new ApiError(400, 'VALIDATION', 'Add your child on the Family tab before opening a checklist.');
        const progressResult = await allcrew.checklistProgress(session.token, checklistId.trim(), childId);
        const existing = directoryRef.current.checklists.find((item) => item.id === progressResult.checklistId);
        if (!existing?.detailsKnown) {
          commitDirectory(
            upsertChecklist(directoryRef.current, {
              id: progressResult.checklistId,
              ownerType: 'event',
              ownerId: '',
              ownerName: '',
              category: 'packing',
              title: 'Checklist',
              items: progressResult.items.map((item, index) => ({ id: item.id, label: item.label, sortOrder: index })),
              organizationId: child.organizationId,
              detailsKnown: false,
            }),
          );
        }
        commitProgress(withProgress(progressRef.current, progressResult));
      });
    },
    [commitDirectory, commitProgress, guard, requireSession],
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
        if (shouldSignOut(error)) await signOut();
        throw error;
      }
    },
    [commitProgress, requireSession, signOut],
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

  const myOrgs = user ? orgsFor(directory, user.id) : [];
  const myChildren = user ? childrenFor(directory, user, myOrgs) : [];
  const mySubgroups = subgroupsFor(directory, myOrgs);
  const myChecklists = checklistsFor(directory, myOrgs);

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
      myOrgs,
      myChildren,
      mySubgroups,
      myChecklists,
      refresh,
      createOrganization,
      joinOrganization,
      linkChild,
      scheduleEvent,
      createSubgroup,
      assignChild,
      schedulePractice,
      addChecklist,
      openChecklist,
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
      myOrgs,
      myChildren,
      mySubgroups,
      myChecklists,
      refresh,
      createOrganization,
      joinOrganization,
      linkChild,
      scheduleEvent,
      createSubgroup,
      assignChild,
      schedulePractice,
      addChecklist,
      openChecklist,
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
