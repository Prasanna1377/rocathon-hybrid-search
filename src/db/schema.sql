CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS creators (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  bio TEXT NOT NULL,
  content_style_tags TEXT[] NOT NULL,
  projected_score NUMERIC NOT NULL,
  follower_count BIGINT NOT NULL,
  total_gmv_30d NUMERIC NOT NULL,
  avg_views_30d NUMERIC NOT NULL,
  engagement_rate NUMERIC NOT NULL,
  gpm NUMERIC NOT NULL,
  major_gender TEXT,
  gender_pct NUMERIC,
  age_ranges TEXT[],
  embedding VECTOR(768)
);

CREATE INDEX IF NOT EXISTS creators_embedding_idx
ON creators
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);