-- Photos (and later videos) uploaded from the app. The file itself lives in S3 (production) or a
-- local folder (DEV / single server); this table only records it. A file that nothing refers to is
-- removed by the scheduled clean-up a day after it was uploaded (media.service.ts).
CREATE TABLE media (
  id            UUID PRIMARY KEY,
  kind          TEXT NOT NULL CHECK (kind IN ('image', 'video')),
  storage_key   TEXT NOT NULL UNIQUE,
  content_type  TEXT NOT NULL,
  size_bytes    INTEGER NOT NULL CHECK (size_bytes > 0),
  created_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX media_created_at_idx ON media (created_at);

-- What to buy: a photo of the actual product, its brand and the shop it comes from.
ALTER TABLE ingredients ADD COLUMN photo_id UUID REFERENCES media(id) ON DELETE SET NULL;
ALTER TABLE ingredients ADD COLUMN brand TEXT;
ALTER TABLE ingredients ADD COLUMN shop TEXT;
CREATE INDEX ingredients_photo_idx ON ingredients (photo_id);
