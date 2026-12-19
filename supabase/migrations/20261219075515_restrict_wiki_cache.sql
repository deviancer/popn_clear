-- Keep the Edge function as the only API path even if future grants change.
create policy "block direct wiki cache access" on public.wiki_comment_cache
  as restrictive for all to anon, authenticated
  using (false) with check (false);
