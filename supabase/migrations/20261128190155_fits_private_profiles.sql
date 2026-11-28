create table public.fits_profiles (
  account_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  version integer not null check (version > 0)
);

alter table public.fits_profiles enable row level security;
revoke all on public.fits_profiles from public, anon, authenticated;
grant select, insert, update (data, version) on public.fits_profiles to authenticated;

create policy fits_owner on public.fits_profiles
  for all to authenticated
  using (account_id = (select auth.uid()) and
         (select auth.jwt()) -> 'app_metadata' ->> 'fits_pilot' = 'true')
  with check (account_id = (select auth.uid()) and
              (select auth.jwt()) -> 'app_metadata' ->> 'fits_pilot' = 'true');
