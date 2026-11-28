create table public.fits_wear_diary (
  account_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null,
  worn_on date not null,
  piece_ids uuid[] not null check (cardinality(piece_ids) between 1 and 24),
  pieces jsonb not null,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  primary key (account_id, id)
);

create index fits_wear_diary_by_day on public.fits_wear_diary
  (account_id, worn_on desc, created_at desc, id);

alter table public.fits_wear_diary enable row level security;
revoke all on public.fits_wear_diary from public, anon, authenticated;
grant select, insert(id,worn_on,piece_ids), update(piece_ids), delete
  on public.fits_wear_diary to authenticated;
grant all on public.fits_wear_diary to service_role;

create policy wearer on public.fits_wear_diary for all to authenticated
using (account_id = (select auth.uid()) and (select auth.jwt())->'app_metadata'->>'fits_pilot' = 'true')
with check (account_id = (select auth.uid()) and (select auth.jwt())->'app_metadata'->>'fits_pilot' = 'true');

-- Derive ordered snapshots from owned inventory inside the write transaction.
-- An unchanged piece keeps its historical name, even after closet cleanup.
create function public.fits_snapshot_worn_pieces() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  previous_pieces jsonb := '[]'::jsonb;
  selected_id uuid;
  selected_name text;
begin
  if cardinality(new.piece_ids) not between 1 and 24
      or (select count(distinct id) from unnest(new.piece_ids) as item(id)) <> cardinality(new.piece_ids) then
    raise exception 'Choose distinct closet pieces' using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' then
    previous_pieces := old.pieces;
    new.version := old.version + 1;
  end if;
  new.pieces := '[]'::jsonb;
  foreach selected_id in array new.piece_ids loop
    select piece->>'name' into selected_name from jsonb_array_elements(previous_pieces) as history(piece)
      where piece->>'id' = selected_id::text;
    if selected_name is null then
      select name into selected_name from public.fits_closet_items
        where account_id = new.account_id and id = selected_id;
    end if;
    if selected_name is null then
      raise exception 'Closet piece unavailable' using errcode = '22023';
    end if;
    new.pieces := new.pieces || jsonb_build_object('id', selected_id, 'name', selected_name);
  end loop;
  return new;
end $$;

revoke all on function public.fits_snapshot_worn_pieces() from public, anon, authenticated;
create trigger fits_wear_diary_snapshot before insert or update on public.fits_wear_diary
for each row execute function public.fits_snapshot_worn_pieces();
