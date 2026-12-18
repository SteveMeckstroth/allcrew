const LEADS: Record<string, string> = {
  COACH_CONFLICT: 'Coach conflict.',
  ROOM_CONFLICT: 'Room conflict.',
  CHILD_CONFLICT: 'Child conflict.',
  SLOT_NOT_OPEN: 'Slot closed.',
  FREE_TIER_ORGANIZATION_LIMIT: 'Free tier limit.',
  FREE_TIER_CHILD_LIMIT: 'Free tier limit.',
  FREE_TIER_PRIVATE_SESSIONS: 'AllCrew Pro required.',
  FREE_TIER_FAMILY_TIMELINE: 'AllCrew Pro required.',
  INVITE_NOT_FOUND: 'Invite code not found.',
  EMAIL_TAKEN: 'Email already used.',
  INVALID_CREDENTIALS: 'Sign-in failed.',
  NOT_A_PARENT: 'Parents only.',
  NOT_A_COACH: 'Coaches only.',
  FORBIDDEN: 'Not allowed.',
  ROSTER_LEADERS_ONLY: 'Leaders only.',
  INVITE_REDEEMED: 'Invite already used.',
  CHILD_ADULT_LIMIT: 'Adult limit.',
  SESSION_REVOKED: 'Signed out on this device.',
  SANDBOX_CHILD_LIMIT: 'Sandbox limit.',
  SANDBOX_COACH_LIMIT: 'Sandbox limit.',
  SANDBOX_ORGANIZATION_LIMIT: 'Sandbox limit.',
  NO_OPEN_COACH_SEAT: 'No open coach seat.',
};

const UPGRADE_CODES = new Set([
  'FREE_TIER_ORGANIZATION_LIMIT',
  'FREE_TIER_CHILD_LIMIT',
  'FREE_TIER_PRIVATE_SESSIONS',
  'FREE_TIER_FAMILY_TIMELINE',
]);

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function explain(error: unknown): string {
  if (error instanceof ApiError) {
    const lead = LEADS[error.code];
    return lead ? `${lead} ${error.message}` : error.message;
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return 'Something went wrong. Try again.';
}

export function isUpgradeError(error: unknown): boolean {
  return error instanceof ApiError && UPGRADE_CODES.has(error.code);
}

export function shouldSignOut(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'AUTH_REQUIRED' || error.code === 'SESSION_REVOKED');
}

export function revokedSessionMessage(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || error.code !== 'SESSION_REVOKED') return undefined;
  return 'This device was signed out. AllCrew keeps 2 active devices, and a newer sign-in replaced this one. Sign in again to continue on this device.';
}
