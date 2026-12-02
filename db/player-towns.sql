CREATE TABLE IF NOT EXISTS willowbrook_player_towns (
  player_id uuid PRIMARY KEY REFERENCES neon_auth."user" (id) ON DELETE CASCADE,
  version integer NOT NULL CHECK (version > 0),
  saved_at timestamptz NOT NULL DEFAULT now(),
  town jsonb NOT NULL
);

-- The server owns this table. Browser-facing Neon roles have no direct access.
ALTER TABLE willowbrook_player_towns ENABLE ROW LEVEL SECURITY;
