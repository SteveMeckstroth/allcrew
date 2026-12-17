export const REFUSALS: Record<string, string> = {
  'the credentials are not valid': 'INVALID_CREDENTIALS',
  'the invite code is not valid': 'INVITE_NOT_FOUND',
  'the Free tier allows 1 organization': 'FREE_TIER_ORGANIZATION_LIMIT',
  'the Free tier allows 1 child': 'FREE_TIER_CHILD_LIMIT',
  'private sessions require AllCrew Pro': 'FREE_TIER_PRIVATE_SESSIONS',
  'the family timeline requires AllCrew Pro': 'FREE_TIER_FAMILY_TIMELINE',
  'the coach is already booked': 'COACH_CONFLICT',
  'the room is already booked': 'ROOM_CONFLICT',
  'the child is already booked': 'CHILD_CONFLICT',
  'the slot is no longer open': 'SLOT_NOT_OPEN',
};
