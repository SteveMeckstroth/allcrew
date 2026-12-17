import type { ChecklistProgress, GroupSchedule, PrivateSessionView, TimelineEntry } from '@/src/api/types';
import { emptyDirectory, isDirectory, type Directory } from '@/src/model/directory';
import { kvGet, kvSet } from '@/src/storage/kv';

const KEY = '@allcrew/crew';

export type ProgressMap = Record<string, Record<string, ChecklistProgress>>;

export interface TimelineBlock {
  code: string;
  message: string;
}

export interface SavedCrew {
  version: 1;
  directory: Directory;
  schedules: Record<string, GroupSchedule>;
  sessions: Record<string, PrivateSessionView[]>;
  progress: ProgressMap;
  timeline: TimelineEntry[];
  timelineBlock: TimelineBlock | null;
  pro: boolean;
}

export function emptyCrew(): SavedCrew {
  return {
    version: 1,
    directory: emptyDirectory,
    schedules: {},
    sessions: {},
    progress: {},
    timeline: [],
    timelineBlock: null,
    pro: false,
  };
}

export function withProgress(map: ProgressMap, progress: ChecklistProgress): ProgressMap {
  return {
    ...map,
    [progress.checklistId]: {
      ...(map[progress.checklistId] ?? {}),
      [progress.childId]: progress,
    },
  };
}

export async function loadCrew(): Promise<SavedCrew> {
  const raw = await kvGet(KEY);
  if (!raw) return emptyCrew();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyCrew();
    const saved = parsed as Partial<SavedCrew>;
    if (!isDirectory(saved.directory)) return emptyCrew();
    return {
      version: 1,
      directory: saved.directory,
      schedules: isRecord(saved.schedules) ? (saved.schedules as SavedCrew['schedules']) : {},
      sessions: isRecord(saved.sessions) ? (saved.sessions as SavedCrew['sessions']) : {},
      progress: isRecord(saved.progress) ? (saved.progress as ProgressMap) : {},
      timeline: Array.isArray(saved.timeline) ? (saved.timeline as TimelineEntry[]) : [],
      timelineBlock: isTimelineBlock(saved.timelineBlock) ? saved.timelineBlock : null,
      pro: saved.pro === true,
    };
  } catch {
    return emptyCrew();
  }
}

export async function saveCrew(saved: SavedCrew): Promise<void> {
  await kvSet(KEY, JSON.stringify(saved));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function isTimelineBlock(value: unknown): value is TimelineBlock {
  if (!value || typeof value !== 'object') return false;
  const block = value as TimelineBlock;
  return typeof block.code === 'string' && typeof block.message === 'string';
}
