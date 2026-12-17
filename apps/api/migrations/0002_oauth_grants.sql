CREATE TABLE oauth_grants (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id),
  client_name TEXT NOT NULL CHECK (client_name IN ('Claude', 'ChatGPT', 'Grok')),
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_oauth_grants_user ON oauth_grants (user_id);
