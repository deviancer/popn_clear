-- Site discussions and imported Wiki snapshots have separate writers.
create table public.song_comments (
  id bigint generated always as identity primary key,
  song_id text not null check (char_length(song_id) <= 600 and song_id ~ '^popn-v2:(4[6-9]|50):(U|N):(EX|H|N|EASY):[^[:space:]]+$'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 500 and content ~ '[^[:space:]　]'),
  created_at timestamptz not null default now()
);
create index song_comments_song_recent on public.song_comments (song_id, id desc);
create index song_comments_user_recent on public.song_comments (user_id, created_at desc);
alter table public.song_comments enable row level security;
revoke all on public.song_comments from public, anon, authenticated;
revoke all on sequence public.song_comments_id_seq from public, anon, authenticated;
grant select on public.song_comments to anon, authenticated;
grant insert (song_id, user_id, content), delete on public.song_comments to authenticated;
grant usage on sequence public.song_comments_id_seq to authenticated;
create policy "read song discussions" on public.song_comments
  for select to anon, authenticated using (true);
create policy "post as self" on public.song_comments
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "remove own comments" on public.song_comments
  for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.check_song_comment() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.user_id is distinct from (select auth.uid()) then
    raise exception using errcode = '42501', message = 'song_comment_user_mismatch';
  end if;
  new.content := btrim(new.content);
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 1));
  if exists (
    select 1 from public.song_comments where user_id = new.user_id
      and created_at > clock_timestamp() - interval '15 seconds'
  ) then
    raise exception 'song_comment_rate_limited';
  end if;
  new.created_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function public.check_song_comment() from public, anon, authenticated;
create trigger check_song_comment_insert before insert on public.song_comments
  for each row execute function public.check_song_comment();

-- Only the Wiki reader can populate or modify the cache. No client-supplied HTML.
create table public.wiki_comment_cache (
  slug text primary key,
  comments jsonb not null check (jsonb_typeof(comments) = 'array'),
  fetched_at timestamptz not null
);
alter table public.wiki_comment_cache enable row level security;
revoke all on public.wiki_comment_cache from public, anon, authenticated;
grant select, insert, update on public.wiki_comment_cache to service_role;
