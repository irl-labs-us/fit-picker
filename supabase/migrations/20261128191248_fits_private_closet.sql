create table public.fits_closet_items (
  account_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  image text check (octet_length(image) <= 524288),
  has_image boolean generated always as (image is not null) stored,
  created_at timestamptz not null default now(),
  primary key (account_id, id)
);

create table public.fits_closet_imports (
  account_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null,
  state text not null default 'pending' check (state in ('pending','confirmed')),
  original text check (octet_length(original) <= 2097152),
  candidates jsonb not null check (jsonb_typeof(candidates) = 'array' and jsonb_array_length(candidates) <= 24 and octet_length(candidates::text) <= 4194304),
  keep_original boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  primary key (account_id, id)
);

alter table public.fits_closet_items enable row level security;
alter table public.fits_closet_imports enable row level security;

revoke all on public.fits_closet_items, public.fits_closet_imports from public, anon, authenticated;
grant select, insert(id,name,image), update(name) on public.fits_closet_items to authenticated;
grant select, insert(id,original,candidates,keep_original), update(state,original,candidates,keep_original), delete on public.fits_closet_imports to authenticated;
grant all on public.fits_closet_items, public.fits_closet_imports to service_role;

create policy closet_item_owner on public.fits_closet_items for all to authenticated
using (account_id = (select auth.uid()) and (select auth.jwt())->'app_metadata'->>'fits_pilot' = 'true')
with check (account_id = (select auth.uid()) and (select auth.jwt())->'app_metadata'->>'fits_pilot' = 'true');

create policy closet_import_owner on public.fits_closet_imports for all to authenticated
using (account_id = (select auth.uid()) and (select auth.jwt())->'app_metadata'->>'fits_pilot' = 'true'
       and (keep_original or state = 'confirmed' or expires_at > now()))
with check (account_id = (select auth.uid()) and (select auth.jwt())->'app_metadata'->>'fits_pilot' = 'true');

-- Confirmation and source deletion share one transaction. The locked receipt makes a retry safe.
create function public.fits_confirm_closet(draft_id uuid, selections jsonb, retain_original boolean)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  draft public.fits_closet_imports;
  entry record;
  idx integer;
begin
  select * into draft from public.fits_closet_imports
    where account_id = auth.uid() and id = draft_id for update;
  if not found then return false; end if;
  if draft.state = 'confirmed' then return true; end if;
  if jsonb_typeof(selections) <> 'object' or selections = '{}'::jsonb or selections is null then
    raise exception 'Choose at least one piece' using errcode = '22023';
  end if;
  for entry in select * from jsonb_each_text(selections) loop
    idx := entry.key::integer;
    if idx < 0 or idx >= jsonb_array_length(draft.candidates) or char_length(btrim(entry.value)) not between 1 and 100 then
      raise exception 'Invalid garment selection' using errcode = '22023';
    end if;
    insert into public.fits_closet_items(name,image) values (btrim(entry.value), draft.candidates->idx->>'image');
  end loop;
  update public.fits_closet_imports set state='confirmed', keep_original=retain_original,
    original=case when retain_original then original else null end, candidates='[]'::jsonb
    where account_id=auth.uid() and id=draft_id;
  return true;
end $$;
revoke all on function public.fits_confirm_closet(uuid,jsonb,boolean) from public, anon;
grant execute on function public.fits_confirm_closet(uuid,jsonb,boolean) to authenticated;

create extension if not exists pg_cron;
select cron.schedule('fits-expire-closet-imports', '* * * * *',
  $$delete from public.fits_closet_imports where state='pending' and not keep_original and expires_at <= now()$$);
