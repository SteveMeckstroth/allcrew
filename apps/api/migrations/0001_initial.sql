CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('coach', 'parent')),
  created_at TEXT NOT NULL
);

CREATE TABLE auth_sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id),
  created_at TEXT NOT NULL
);

CREATE TABLE organizations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('dance_cheer_studio', 'sports_team', 'scout_troop', 'club')),
  invite_code TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES users (id),
  created_at TEXT NOT NULL
);

CREATE TABLE memberships (
  organization_id TEXT NOT NULL REFERENCES organizations (id),
  user_id TEXT NOT NULL REFERENCES users (id),
  role TEXT NOT NULL CHECK (role IN ('leader', 'parent')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (organization_id, user_id)
);

CREATE TABLE children (
  id TEXT PRIMARY KEY,
  parent_user_id TEXT NOT NULL REFERENCES users (id),
  organization_id TEXT NOT NULL REFERENCES organizations (id),
  name TEXT NOT NULL,
  birth_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations (id),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('performance', 'competition', 'tournament', 'campout', 'council_event')),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  location TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE subgroups (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations (id),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('routine', 'patrol', 'sub_group')),
  created_at TEXT NOT NULL
);

CREATE TABLE subgroup_assignments (
  subgroup_id TEXT NOT NULL REFERENCES subgroups (id),
  child_id TEXT NOT NULL REFERENCES children (id),
  position TEXT NOT NULL,
  PRIMARY KEY (subgroup_id, child_id)
);

CREATE TABLE practices (
  id TEXT PRIMARY KEY,
  subgroup_id TEXT NOT NULL REFERENCES subgroups (id),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  location TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE checklists (
  id TEXT PRIMARY KEY,
  owner_type TEXT NOT NULL CHECK (owner_type IN ('event', 'subgroup')),
  owner_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('gear', 'costume', 'uniform', 'packing')),
  title TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE checklist_items (
  id TEXT PRIMARY KEY,
  checklist_id TEXT NOT NULL REFERENCES checklists (id),
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE checklist_checks (
  item_id TEXT NOT NULL REFERENCES checklist_items (id),
  child_id TEXT NOT NULL REFERENCES children (id),
  completed INTEGER NOT NULL CHECK (completed IN (0, 1)),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (item_id, child_id)
);

CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations (id),
  name TEXT NOT NULL,
  UNIQUE (organization_id, name)
);

CREATE TABLE session_slots (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations (id),
  coach_user_id TEXT NOT NULL REFERENCES users (id),
  room_id TEXT NOT NULL REFERENCES rooms (id),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'booked')),
  created_at TEXT NOT NULL
);

CREATE TABLE session_bookings (
  id TEXT PRIMARY KEY,
  slot_id TEXT NOT NULL UNIQUE REFERENCES session_slots (id),
  child_id TEXT NOT NULL REFERENCES children (id),
  parent_user_id TEXT NOT NULL REFERENCES users (id),
  driver_name TEXT NOT NULL,
  driver_overlap INTEGER NOT NULL DEFAULT 0 CHECK (driver_overlap IN (0, 1)),
  created_at TEXT NOT NULL
);

CREATE TABLE entitlements (
  user_id TEXT PRIMARY KEY REFERENCES users (id),
  entitlement_id TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('trial', 'revenuecat')),
  status TEXT NOT NULL CHECK (status IN ('active', 'expired')),
  ends_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_memberships_user ON memberships (user_id);
CREATE INDEX idx_children_parent ON children (parent_user_id);
CREATE INDEX idx_events_org_start ON events (organization_id, starts_at);
CREATE INDEX idx_slots_coach_start ON session_slots (coach_user_id, starts_at);
CREATE INDEX idx_slots_room_start ON session_slots (room_id, starts_at);
CREATE INDEX idx_bookings_child ON session_bookings (child_id);
CREATE INDEX idx_auth_sessions_user ON auth_sessions (user_id);
