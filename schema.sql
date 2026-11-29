-- ============================================================
-- AI Flix Cameroon — Supabase PostgreSQL Schema
-- Run this SQL in the Supabase SQL Editor
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── 1. USERS (extends Supabase Auth) ────────────────────────
CREATE TABLE IF NOT EXISTS public.users (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  full_name   TEXT,
  avatar_url  TEXT,
  language    TEXT DEFAULT 'en' CHECK (language IN ('en', 'fr')),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-create a profile row when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ── 2. TOPICS ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.topics (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        TEXT NOT NULL UNIQUE,
  description TEXT,
  icon        TEXT,           -- emoji or icon name
  sort_order  INT DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── 3. FILMS ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.films (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id         UUID REFERENCES public.topics(id) ON DELETE SET NULL,
  title            TEXT NOT NULL,
  description      TEXT,
  thumbnail_url    TEXT,
  total_seasons    INT DEFAULT 1,
  price_per_season INT DEFAULT 500,  -- FCFA
  featured         BOOLEAN DEFAULT FALSE,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ── 4. SEASONS ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.seasons (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  film_id         UUID REFERENCES public.films(id) ON DELETE CASCADE,
  season_number   INT NOT NULL,
  title           TEXT,
  description     TEXT,
  is_free_preview BOOLEAN DEFAULT FALSE,  -- first part only; handled in app logic
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (film_id, season_number)
);

-- ── 5. PARTS ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.parts (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  season_id     UUID REFERENCES public.seasons(id) ON DELETE CASCADE,
  part_number   INT NOT NULL,
  title         TEXT NOT NULL,
  video_url     TEXT,           -- Supabase Storage public URL
  thumbnail_url TEXT,
  duration      INT DEFAULT 0,  -- seconds
  description   TEXT,
  is_free       BOOLEAN DEFAULT FALSE,  -- true only for part 1 of season 1
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (season_id, part_number)
);

-- ── 6. PURCHASES ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.purchases (
  id                       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id                  UUID REFERENCES public.users(id) ON DELETE CASCADE,
  season_id                UUID REFERENCES public.seasons(id) ON DELETE CASCADE,
  amount                   INT DEFAULT 500,
  payment_status           TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending','success','failed')),
  mtn_momo_transaction_id  TEXT,
  momo_number              TEXT,
  created_at               TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, season_id)  -- one purchase per user per season
);

-- ── 7. WATCH HISTORY ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.watch_history (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id          UUID REFERENCES public.users(id) ON DELETE CASCADE,
  part_id          UUID REFERENCES public.parts(id) ON DELETE CASCADE,
  progress_seconds INT DEFAULT 0,
  completed        BOOLEAN DEFAULT FALSE,
  watched_at       TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, part_id)
);

-- ── 8. FAVORITES ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.favorites (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID REFERENCES public.users(id) ON DELETE CASCADE,
  film_id    UUID REFERENCES public.films(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, film_id)
);

-- ── ROW LEVEL SECURITY ───────────────────────────────────────
ALTER TABLE public.users         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watch_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites     ENABLE ROW LEVEL SECURITY;

-- Users can only read/update their own profile
CREATE POLICY "users_own_profile" ON public.users
  FOR ALL USING (auth.uid() = id);

-- Users can only see their own purchases
CREATE POLICY "purchases_own" ON public.purchases
  FOR ALL USING (auth.uid() = user_id);

-- Users can only see/write their own watch history
CREATE POLICY "watch_history_own" ON public.watch_history
  FOR ALL USING (auth.uid() = user_id);

-- Users can only manage their own favorites
CREATE POLICY "favorites_own" ON public.favorites
  FOR ALL USING (auth.uid() = user_id);

-- Topics, films, seasons, parts are publicly readable
ALTER TABLE public.topics  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.films   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parts   ENABLE ROW LEVEL SECURITY;

CREATE POLICY "topics_public_read"  ON public.topics  FOR SELECT USING (true);
CREATE POLICY "films_public_read"   ON public.films   FOR SELECT USING (true);
CREATE POLICY "seasons_public_read" ON public.seasons FOR SELECT USING (true);
CREATE POLICY "parts_public_read"   ON public.parts   FOR SELECT USING (true);

-- ── SAMPLE SEED DATA ─────────────────────────────────────────
INSERT INTO public.topics (name, description, icon, sort_order) VALUES
  ('Action',        'AI-generated action & adventure series',   '⚔️',  1),
  ('Romance',       'AI-generated love stories',                '❤️',  2),
  ('Comedy',        'AI-generated comedy series',               '😂',  3),
  ('Bible Stories', 'AI-generated biblical narratives',         '✝️',  4),
  ('Education',     'AI-generated educational content',         '📚',  5),
  ('Sci-Fi',        'AI-generated science fiction series',      '🚀',  6)
ON CONFLICT (name) DO NOTHING;