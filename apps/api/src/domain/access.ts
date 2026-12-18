import { addDays } from './time.ts';

export const SANDBOX_ORGANIZATION_CAP = 1;
export const SANDBOX_LEADER_CAP = 2;
export const SANDBOX_CHILD_CAP = 5;
export const MAX_LINKED_ADULTS = 4;
export const MAX_ACTIVE_DEVICES = 2;
/** Inclusive of the creation day: open on day 14, closed on day 15. */
export const SETUP_WINDOW_DAYS = 14;
export const WAIVED_COACH_SEAT_PRICE_USD = 0;

/** Last calendar day the full-roster setup window is still open. */
export function setupWindowEndsOn(createdAt: string): string {
  return addDays(`${createdAt.slice(0, 10)}T00:00:00`, SETUP_WINDOW_DAYS - 1).slice(0, 10);
}

export function isSetupWindowOpen(createdAt: string, now: string): boolean {
  const closesOn = addDays(`${createdAt.slice(0, 10)}T00:00:00`, SETUP_WINDOW_DAYS).slice(0, 10);
  return now.slice(0, 10) < closesOn;
}

/**
 * 3 paying parents waive 2 coach seats. Every 3 more parents waive 1 more seat
 * (5 → 2, 6 → 3, 8 → 3, 9 → 4).
 */
export function waivedCoachSeats(payingParents: number): number {
  if (payingParents < 3) return 0;
  return SANDBOX_LEADER_CAP + Math.floor((payingParents - 3) / 3);
}

/** Sandbox always keeps 2 leader seats. Paying parents can open more. */
export function openLeaderSeats(payingParents: number): number {
  return Math.max(SANDBOX_LEADER_CAP, waivedCoachSeats(payingParents));
}
