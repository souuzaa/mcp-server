CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE reviews (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tool       VARCHAR(50)  NOT NULL,
  language   VARCHAR(50),
  code       TEXT         NOT NULL,
  result     TEXT         NOT NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reviews_tool ON reviews(tool);
CREATE INDEX idx_reviews_created_at ON reviews(created_at DESC);
