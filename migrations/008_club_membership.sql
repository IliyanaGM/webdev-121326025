ALTER TABLE clubs ADD COLUMN join_code TEXT NOT NULL UNIQUE DEFAULT upper(substr(md5(random()::text), 1, 8));
CREATE TABLE club_members (
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (club_id, user_id)
);
