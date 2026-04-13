-- Asphodel: Supabase schema (v7 brief)
-- Run this in the Supabase SQL Editor.
-- Safe to run on a fresh project OR over the earlier minimal schema.
-- Uses Gemini `text-embedding-004` → 768-dim vectors.

-- Enable pgvector
create extension if not exists vector;

-- ============================================================================
-- NOTES
-- ============================================================================
create table if not exists public.notes (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  raw_content text,
  distilled_content text,
  distilled_v1 text,
  type_tag text,
  embedding vector(768),
  capture_hour int,
  source_note_ids uuid[],
  thread_parent_id uuid references public.notes(id) on delete set null,
  share_token text unique,
  reaction_emoji text,
  task_completed_at timestamptz,
  question_answered_at timestamptz,
  split_dismissed boolean default false,
  aging_dismissed boolean default false,
  created_at timestamptz default now() not null,
  last_edited_at timestamptz default now() not null,
  distilled_at timestamptz,
  archived_at timestamptz,
  cleared_at timestamptz,
  aging_warned_at timestamptz
);

-- ============================================================================
-- USER PROFILE FIELDS (profile setup feature)
-- ============================================================================
alter table public.user_profiles add column if not exists display_name text;
alter table public.user_profiles add column if not exists age smallint;
alter table public.user_profiles add column if not exists education_level text;
alter table public.user_profiles add column if not exists country text;
alter table public.user_profiles add column if not exists occupation text;
alter table public.user_profiles add column if not exists profile_completed boolean default false;

do $$ begin
  alter table public.user_profiles drop constraint if exists user_profiles_education_level_check;
exception when undefined_object then null;
end $$;
alter table public.user_profiles add constraint user_profiles_education_level_check
  check (education_level is null or education_level in (
    'high-school', 'undergraduate', 'postgraduate', 'vocational', 'other', 'prefer-not-to-say'
  ));

-- Safe migration for existing tables
alter table public.notes add column if not exists distilled_v1 text;
alter table public.notes add column if not exists capture_hour int;
alter table public.notes add column if not exists source_note_ids uuid[];
alter table public.notes add column if not exists thread_parent_id uuid references public.notes(id) on delete set null;
alter table public.notes add column if not exists share_token text;
alter table public.notes add column if not exists reaction_emoji text;
alter table public.notes add column if not exists task_completed_at timestamptz;
alter table public.notes add column if not exists question_answered_at timestamptz;
alter table public.notes add column if not exists split_dismissed boolean default false;
alter table public.notes add column if not exists aging_dismissed boolean default false;
alter table public.notes add column if not exists aging_warned_at timestamptz;

-- type_tag check constraint (include 'feeling')
do $$ begin
  alter table public.notes drop constraint if exists notes_type_tag_check;
exception when undefined_object then null;
end $$;
alter table public.notes
  add constraint notes_type_tag_check check (
    type_tag is null or type_tag in (
      'idea', 'task', 'question', 'observation',
      'reference', 'lecture-note', 'feeling'
    )
  );

-- Ensure embedding is vector(768). If a different dimension exists, recreate.
do $$
declare
  col_exists boolean;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'notes' and column_name = 'embedding'
  ) into col_exists;
  if not col_exists then
    alter table public.notes add column embedding vector(768);
  else
    begin
      alter table public.notes alter column embedding type vector(768);
    exception when others then
      alter table public.notes drop column embedding;
      alter table public.notes add column embedding vector(768);
    end;
  end if;
end $$;

-- unique share_token (nullable allowed)
create unique index if not exists idx_notes_share_token
  on public.notes(share_token) where share_token is not null;

-- ============================================================================
-- SURFACES (AI observations + souls from the field)
-- ============================================================================
create table if not exists public.surfaces (
  id uuid default gen_random_uuid() primary key,
  note_id uuid references public.notes(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  surface_text text not null,
  surface_type text not null default 'standard',
  source_note_id uuid references public.notes(id) on delete set null,
  confidence float not null,
  dismissed_at timestamptz,
  responded_at timestamptz,
  response_text text,
  created_at timestamptz default now() not null
);

alter table public.surfaces add column if not exists surface_type text default 'standard';
alter table public.surfaces add column if not exists source_note_id uuid references public.notes(id) on delete set null;
alter table public.surfaces add column if not exists response_text text;

do $$ begin
  alter table public.surfaces drop constraint if exists surfaces_surface_type_check;
exception when undefined_object then null;
end $$;
alter table public.surfaces add constraint surfaces_surface_type_check
  check (surface_type in ('standard', 'soul'));

-- ============================================================================
-- WEEKLY DIGESTS
-- ============================================================================
create table if not exists public.weekly_digests (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  week_start timestamptz not null,
  theme_text text not null,
  evidence_note_ids uuid[] default '{}',
  open_question text,
  viewed_at timestamptz,
  created_at timestamptz default now() not null
);

-- ============================================================================
-- NOTE CONNECTIONS
-- ============================================================================
create table if not exists public.note_connections (
  id uuid default gen_random_uuid() primary key,
  note_a_id uuid references public.notes(id) on delete cascade not null,
  note_b_id uuid references public.notes(id) on delete cascade not null,
  similarity_score float not null,
  connection_type text not null default 'recent',
  detected_at timestamptz default now() not null
);

alter table public.note_connections add column if not exists connection_type text default 'recent';
do $$ begin
  alter table public.note_connections drop constraint if exists note_connections_connection_type_check;
exception when undefined_object then null;
end $$;
alter table public.note_connections add constraint note_connections_connection_type_check
  check (connection_type in ('recent', 'soul', 'constellation'));

-- ============================================================================
-- NOTE REACTIONS
-- ============================================================================
create table if not exists public.note_reactions (
  id uuid default gen_random_uuid() primary key,
  note_id uuid references public.notes(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  emoji text not null,
  created_at timestamptz default now() not null,
  unique(note_id, user_id)
);

-- ============================================================================
-- IMPORTS (junk drawer)
-- ============================================================================
create table if not exists public.imports (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  source text not null check (source in ('apple_notes', 'notion', 'keep', 'text')),
  item_count int not null default 0,
  processed_count int not null default 0,
  started_at timestamptz default now() not null,
  completed_at timestamptz
);

-- ============================================================================
-- USER PROFILES (subscription, preferences)
-- ============================================================================
create table if not exists public.user_profiles (
  user_id uuid references auth.users(id) on delete cascade primary key,
  plan text not null default 'free' check (plan in ('free', 'paid')),
  stripe_customer_id text,
  stripe_subscription_id text,
  is_student boolean default false,
  onboarded boolean default false,
  auto_clear_enabled boolean default true,
  field_ambience boolean default false,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- ============================================================================
-- INDEXES
-- ============================================================================
create index if not exists idx_notes_user_id on public.notes(user_id);
create index if not exists idx_notes_last_edited on public.notes(last_edited_at desc);
create index if not exists idx_notes_archived on public.notes(archived_at) where archived_at is not null;
create index if not exists idx_notes_cleared on public.notes(cleared_at) where cleared_at is not null;
create index if not exists idx_notes_created on public.notes(created_at desc);
create index if not exists idx_notes_thread on public.notes(thread_parent_id) where thread_parent_id is not null;
create index if not exists idx_surfaces_note_id on public.surfaces(note_id);
create index if not exists idx_surfaces_user_id on public.surfaces(user_id);
create index if not exists idx_surfaces_type on public.surfaces(surface_type);
create index if not exists idx_weekly_digests_user on public.weekly_digests(user_id);
create index if not exists idx_weekly_digests_week on public.weekly_digests(week_start desc);
create index if not exists idx_note_connections_a on public.note_connections(note_a_id);
create index if not exists idx_note_connections_b on public.note_connections(note_b_id);
create index if not exists idx_note_reactions_note on public.note_reactions(note_id);

-- pgvector HNSW (fallback to ivfflat on older pgvector)
do $$ begin
  if not exists (
    select 1 from pg_indexes where schemaname = 'public' and indexname = 'idx_notes_embedding'
  ) then
    begin
      create index idx_notes_embedding on public.notes
        using hnsw (embedding vector_cosine_ops);
    exception when others then
      create index idx_notes_embedding on public.notes
        using ivfflat (embedding vector_cosine_ops) with (lists = 100);
    end;
  end if;
end $$;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================
alter table public.notes enable row level security;
alter table public.surfaces enable row level security;
alter table public.weekly_digests enable row level security;
alter table public.note_connections enable row level security;
alter table public.note_reactions enable row level security;
alter table public.imports enable row level security;
alter table public.user_profiles enable row level security;

do $$ begin
  drop policy if exists "Users can view own notes" on public.notes;
  drop policy if exists "Users can insert own notes" on public.notes;
  drop policy if exists "Users can update own notes" on public.notes;
  drop policy if exists "Users can delete own notes" on public.notes;
  drop policy if exists "Public shared notes are viewable" on public.notes;
  drop policy if exists "Users can view own surfaces" on public.surfaces;
  drop policy if exists "Users can update own surfaces" on public.surfaces;
  drop policy if exists "Users can view own digests" on public.weekly_digests;
  drop policy if exists "Users can update own digests" on public.weekly_digests;
  drop policy if exists "Users can view own connections" on public.note_connections;
  drop policy if exists "Users can view own reactions" on public.note_reactions;
  drop policy if exists "Users can insert own reactions" on public.note_reactions;
  drop policy if exists "Users can delete own reactions" on public.note_reactions;
  drop policy if exists "Users can view own imports" on public.imports;
  drop policy if exists "Users can insert own imports" on public.imports;
  drop policy if exists "Users can view own profile" on public.user_profiles;
  drop policy if exists "Users can insert own profile" on public.user_profiles;
  drop policy if exists "Users can update own profile" on public.user_profiles;
  drop policy if exists "Service role full access notes" on public.notes;
  drop policy if exists "Service role full access surfaces" on public.surfaces;
  drop policy if exists "Service role full access digests" on public.weekly_digests;
  drop policy if exists "Service role full access connections" on public.note_connections;
exception when undefined_object then null;
end $$;

create policy "Users can view own notes" on public.notes
  for select using (auth.uid() = user_id);
create policy "Users can insert own notes" on public.notes
  for insert with check (auth.uid() = user_id);
create policy "Users can update own notes" on public.notes
  for update using (auth.uid() = user_id);
create policy "Users can delete own notes" on public.notes
  for delete using (auth.uid() = user_id);

create policy "Public shared notes are viewable" on public.notes
  for select using (share_token is not null);

create policy "Users can view own surfaces" on public.surfaces
  for select using (auth.uid() = user_id);
create policy "Users can update own surfaces" on public.surfaces
  for update using (auth.uid() = user_id);

create policy "Users can view own digests" on public.weekly_digests
  for select using (auth.uid() = user_id);
create policy "Users can update own digests" on public.weekly_digests
  for update using (auth.uid() = user_id);

create policy "Users can view own connections" on public.note_connections
  for select using (
    exists (
      select 1 from public.notes
      where (notes.id = note_connections.note_a_id or notes.id = note_connections.note_b_id)
        and notes.user_id = auth.uid()
    )
  );

create policy "Users can view own reactions" on public.note_reactions
  for select using (auth.uid() = user_id);
create policy "Users can insert own reactions" on public.note_reactions
  for insert with check (auth.uid() = user_id);
create policy "Users can delete own reactions" on public.note_reactions
  for delete using (auth.uid() = user_id);

create policy "Users can view own imports" on public.imports
  for select using (auth.uid() = user_id);
create policy "Users can insert own imports" on public.imports
  for insert with check (auth.uid() = user_id);

create policy "Users can view own profile" on public.user_profiles
  for select using (auth.uid() = user_id);
create policy "Users can insert own profile" on public.user_profiles
  for insert with check (auth.uid() = user_id);
create policy "Users can update own profile" on public.user_profiles
  for update using (auth.uid() = user_id);

-- ============================================================================
-- RPC: SOUL SURFACING (archived notes older than 21d, similarity > 0.86)
-- ============================================================================
create or replace function public.find_soul_match(
  p_user_id uuid,
  p_embedding vector(768),
  p_exclude_id uuid,
  p_min_similarity float default 0.86
)
returns table (note_id uuid, similarity float)
language sql
security definer
set search_path = public
as $$
  select id as note_id, 1 - (embedding <=> p_embedding) as similarity
  from public.notes
  where user_id = p_user_id
    and id <> p_exclude_id
    and embedding is not null
    and archived_at is not null
    and archived_at < now() - interval '21 days'
    and (1 - (embedding <=> p_embedding)) > p_min_similarity
  order by embedding <=> p_embedding asc
  limit 1;
$$;

-- ============================================================================
-- RPC: SEMANTIC SEARCH
-- ============================================================================
create or replace function public.semantic_search(
  p_user_id uuid,
  p_embedding vector(768),
  p_limit int default 8,
  p_since timestamptz default null,
  p_until timestamptz default null
)
returns table (
  id uuid,
  raw_content text,
  distilled_content text,
  type_tag text,
  created_at timestamptz,
  last_edited_at timestamptz,
  archived_at timestamptz,
  similarity float
)
language sql
security definer
set search_path = public
as $$
  select
    n.id,
    n.raw_content,
    n.distilled_content,
    n.type_tag,
    n.created_at,
    n.last_edited_at,
    n.archived_at,
    1 - (n.embedding <=> p_embedding) as similarity
  from public.notes n
  where n.user_id = p_user_id
    and n.embedding is not null
    and n.cleared_at is null
    and (p_since is null or n.created_at >= p_since)
    and (p_until is null or n.created_at <= p_until)
    and (n.type_tag is null or n.type_tag <> 'feeling')
  order by n.embedding <=> p_embedding asc
  limit p_limit;
$$;

-- ============================================================================
-- RPC: FIND RECENT CONNECTIONS (14 day window)
-- ============================================================================
create or replace function public.find_recent_connections(
  p_user_id uuid,
  p_embedding vector(768),
  p_exclude_id uuid,
  p_min_similarity float default 0.82,
  p_limit int default 3
)
returns table (note_id uuid, similarity float)
language sql
security definer
set search_path = public
as $$
  select id as note_id, 1 - (embedding <=> p_embedding) as similarity
  from public.notes
  where user_id = p_user_id
    and id <> p_exclude_id
    and embedding is not null
    and created_at > now() - interval '14 days'
    and (1 - (embedding <=> p_embedding)) > p_min_similarity
  order by embedding <=> p_embedding asc
  limit p_limit;
$$;

-- ============================================================================
-- TRIGGER: auto-create user_profile on signup
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (user_id, plan)
  values (new.id, 'free')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- TRIGGER: set capture_hour from created_at on insert
-- ============================================================================
create or replace function public.set_capture_hour()
returns trigger
language plpgsql
as $$
begin
  if new.capture_hour is null then
    new.capture_hour := extract(hour from (new.created_at at time zone 'utc'))::int;
  end if;
  return new;
end;
$$;

drop trigger if exists notes_set_capture_hour on public.notes;
create trigger notes_set_capture_hour
  before insert on public.notes
  for each row execute function public.set_capture_hour();
