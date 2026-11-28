alter table public.fits_closet_imports
  add column review_progress jsonb not null default '{}'::jsonb
  check (jsonb_typeof(review_progress) = 'object' and octet_length(review_progress::text) <= 32768);
grant update(review_progress) on public.fits_closet_imports to authenticated;

-- Apply just the edited fields while holding the draft row lock.
create function public.fits_save_review(draft_id uuid, edits jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  piece_count integer;
  field record;
begin
  select jsonb_array_length(candidates) into piece_count from public.fits_closet_imports
    where account_id = auth.uid() and id = draft_id and state = 'pending' for update;
  if not found then return false; end if;
  if jsonb_typeof(edits) is distinct from 'object' then
    raise exception 'Expected review fields' using errcode = '22023';
  end if;
  for field in select * from jsonb_each(edits) loop
    if field.key <> 'keep_original' then
      if field.key !~ '^(name|keep)_(0|[1-9][0-9]?)$' then
        raise exception 'Unknown review field' using errcode = '22023';
      end if;
      if split_part(field.key, '_', 2)::integer >= piece_count then
        raise exception 'Unknown piece' using errcode = '22023';
      end if;
    end if;
    if (left(field.key,5) = 'name_' and (jsonb_typeof(field.value) <> 'string' or char_length(field.value #>> '{}') > 100))
      or (left(field.key,5) = 'keep_' and jsonb_typeof(field.value) <> 'boolean') then
      raise exception 'Invalid review value' using errcode = '22023';
    end if;
  end loop;
  update public.fits_closet_imports set review_progress = review_progress || edits
    where account_id = auth.uid() and id = draft_id;
  return true;
end $$;
revoke all on function public.fits_save_review(uuid,jsonb) from public, anon;
grant execute on function public.fits_save_review(uuid,jsonb) to authenticated;
