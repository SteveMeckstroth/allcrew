-- Roster children are created by a coach or leader. Linked adults live in
-- child_links (at most 4 per child, enforced by the API). parent_user_id stays
-- the first linked adult once someone redeems; until then it holds the creator
-- and has_parent_link is 0 so the child is on the roster without a parent.

ALTER TABLE children ADD COLUMN created_by TEXT REFERENCES users (id);
ALTER TABLE children ADD COLUMN has_parent_link INTEGER NOT NULL DEFAULT 0;
UPDATE children SET created_by = parent_user_id, has_parent_link = 1;

CREATE TABLE child_links (
  child_id TEXT NOT NULL REFERENCES children (id),
  user_id TEXT NOT NULL REFERENCES users (id),
  created_at TEXT NOT NULL,
  PRIMARY KEY (child_id, user_id)
);

INSERT INTO child_links (child_id, user_id, created_at)
SELECT id, parent_user_id, created_at FROM children WHERE has_parent_link = 1;

CREATE INDEX idx_child_links_user ON child_links (user_id);
CREATE INDEX idx_children_org ON children (organization_id);

-- One account can lead an organization and be a linked parent there too.
CREATE TABLE memberships_v2 (
  organization_id TEXT NOT NULL REFERENCES organizations (id),
  user_id TEXT NOT NULL REFERENCES users (id),
  role TEXT NOT NULL CHECK (role IN ('leader', 'parent')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (organization_id, user_id, role)
);

INSERT INTO memberships_v2 (organization_id, user_id, role, created_at)
SELECT organization_id, user_id, role, created_at FROM memberships;

DROP TABLE memberships;
ALTER TABLE memberships_v2 RENAME TO memberships;
CREATE INDEX idx_memberships_user ON memberships (user_id);
CREATE INDEX idx_memberships_org ON memberships (organization_id);

-- Single-use family codes (one child) and leader codes (full leader access).
CREATE TABLE invites (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('family', 'leader')),
  organization_id TEXT NOT NULL REFERENCES organizations (id),
  child_id TEXT REFERENCES children (id),
  created_by TEXT NOT NULL REFERENCES users (id),
  redeemed_by TEXT REFERENCES users (id),
  redeemed_at TEXT,
  created_at TEXT NOT NULL,
  CHECK ((kind = 'family' AND child_id IS NOT NULL) OR (kind = 'leader' AND child_id IS NULL))
);

CREATE INDEX idx_invites_org ON invites (organization_id);
CREATE INDEX idx_invites_child ON invites (child_id);
CREATE INDEX idx_invites_redeemed_by ON invites (redeemed_by);

-- At most 2 active devices. Same device_id refreshes; a third revokes the
-- least-recently-refreshed session (lowest refresh_seq).
ALTER TABLE auth_sessions ADD COLUMN device_id TEXT;
ALTER TABLE auth_sessions ADD COLUMN last_refreshed_at TEXT;
ALTER TABLE auth_sessions ADD COLUMN refresh_seq INTEGER NOT NULL DEFAULT 0;
ALTER TABLE auth_sessions ADD COLUMN revoked_at TEXT;
UPDATE auth_sessions SET last_refreshed_at = created_at WHERE last_refreshed_at IS NULL;

CREATE INDEX idx_auth_sessions_device ON auth_sessions (user_id, device_id, revoked_at);
CREATE INDEX idx_checklists_owner ON checklists (owner_type, owner_id);
