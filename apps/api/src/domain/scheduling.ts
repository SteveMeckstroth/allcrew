export interface TimeSpan {
  id: string;
  startsAt: string;
  endsAt: string;
}

/** Adjacent ranges (one ends when the next starts) do not overlap. */
export function intervalsOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function conflictingIds(items: TimeSpan[]): Set<string> {
  const flagged = new Set<string>();
  for (let i = 0; i < items.length; i += 1) {
    const left = items[i];
    if (!left) continue;
    for (let j = i + 1; j < items.length; j += 1) {
      const right = items[j];
      if (!right) continue;
      if (intervalsOverlap(left.startsAt, left.endsAt, right.startsAt, right.endsAt)) {
        flagged.add(left.id);
        flagged.add(right.id);
      }
    }
  }
  return flagged;
}

export function normalizeDriver(name: string): string {
  return name.trim().toLowerCase();
}

export function flagOverlapsWithinGroups<T extends TimeSpan>(
  items: T[],
  groupKey: (item: T) => string | null,
): Set<string> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = groupKey(item);
    if (!key) continue;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  const flagged = new Set<string>();
  for (const group of groups.values()) {
    for (const id of conflictingIds(group)) flagged.add(id);
  }
  return flagged;
}
