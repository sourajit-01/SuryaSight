-- The public/anon clients may read published presets; users see only their own
-- rows. All scenario snapshot and tariff writes go through the trusted server.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'or')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.scenarios (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  location_label text not null check (char_length(location_label) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index scenarios_owner_recent_idx on public.scenarios (owner_id, updated_at desc, id);

create table public.scenario_versions (
  scenario_id uuid not null references public.scenarios(id) on delete cascade,
  version int not null check (version > 0 and version <= 100),
  input jsonb not null check (jsonb_typeof(input) = 'object' and pg_column_size(input) <= 24576),
  output jsonb not null check (jsonb_typeof(output) = 'object' and pg_column_size(output) <= 24576),
  engine_version text not null check (char_length(engine_version) between 1 and 80),
  tariff_preset_version text not null check (char_length(tariff_preset_version) between 1 and 80),
  data_mode text not null check (data_mode = 'Synthetic demo'),
  created_at timestamptz not null default now(),
  primary key (scenario_id, version)
);

create table public.tariff_presets (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(btrim(label)) between 1 and 100),
  region text not null default 'Odisha' check (char_length(btrim(region)) between 1 and 100),
  import_rate numeric(12,6) not null check (import_rate between 0 and 100),
  export_rate numeric(12,6) not null check (export_rate between 0 and 100),
  source_url text check (source_url is null or (char_length(source_url) <= 500 and source_url like 'https://%')),
  applicability text not null check (char_length(btrim(applicability)) between 1 and 500),
  effective_date date not null,
  version text not null unique default (gen_random_uuid()::text),
  status text not null default 'draft' check (status in ('draft','published')),
  is_demo boolean not null default true,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  check (is_demo or source_url is not null),
  check ((status = 'published') = (published_at is not null))
);
create index tariff_presets_published_idx on public.tariff_presets (effective_date desc) where status = 'published';

create table public.admin_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.scenarios enable row level security;
alter table public.scenario_versions enable row level security;
alter table public.tariff_presets enable row level security;
alter table public.admin_memberships enable row level security;

revoke all on public.profiles, public.scenarios, public.scenario_versions, public.tariff_presets, public.admin_memberships from public, anon, authenticated;
grant select on public.profiles, public.scenarios, public.scenario_versions, public.admin_memberships to authenticated;
grant select on public.tariff_presets to anon, authenticated;
grant insert (id, display_name, preferred_language), update (display_name, preferred_language)
  on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles, public.scenarios, public.scenario_versions, public.tariff_presets, public.admin_memberships to service_role;

create policy profile_read_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profile_insert_own on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profile_update_own on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy scenarios_read_own on public.scenarios for select to authenticated using (owner_id = (select auth.uid()));
create policy versions_read_own on public.scenario_versions for select to authenticated using (
  exists (select 1 from public.scenarios s where s.id = scenario_versions.scenario_id and s.owner_id = (select auth.uid()))
);
create policy public_preset_read on public.tariff_presets for select to anon, authenticated using (status = 'published');
create policy membership_read_own on public.admin_memberships for select to authenticated using (user_id = (select auth.uid()));

create function public.ss_touch_profile() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger ss_profiles_updated before update on public.profiles for each row execute function public.ss_touch_profile();
revoke execute on function public.ss_touch_profile() from public, anon, authenticated;

-- Explicit auth.uid() restriction also covers accidental privileged callers.
create function public.ss_read_scenarios(p_id uuid default null, p_history boolean default false)
returns setof jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id', s.id, 'title', s.title, 'location_label', s.location_label,
                            'created_at', s.created_at, 'updated_at', s.updated_at, 'latest', to_jsonb(v) - 'scenario_id')
       || case when p_history then
         jsonb_build_object('versions', (select coalesce(jsonb_agg(to_jsonb(h) - 'scenario_id' order by h.version desc),'[]'::jsonb)
                                           from public.scenario_versions h where h.scenario_id = s.id))
         else '{}'::jsonb end
  from public.scenarios s
  join lateral (select * from public.scenario_versions sv where sv.scenario_id = s.id order by sv.version desc limit 1) v on true
  where s.owner_id = (select auth.uid()) and (p_id is null or s.id = p_id)
  order by s.updated_at desc, s.id
  limit 50;
$$;
revoke execute on function public.ss_read_scenarios(uuid,boolean) from public, anon, authenticated;
grant execute on function public.ss_read_scenarios(uuid,boolean) to authenticated;

-- Each call is one database transaction. Lock per owner for the count and
-- per scenario for version increments, and repeat the owner check on writes.
create function public.ss_create_scenario(
  p_owner uuid, p_title text, p_input jsonb default null, p_output jsonb default null,
  p_engine text default null, p_tariff text default null, p_mode text default null,
  p_duplicate_id uuid default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  new_id uuid;
  snapshot public.scenario_versions%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text, 173));
  if (select count(*) from public.scenarios where owner_id = p_owner) >= 50 then
    raise exception 'ss_scenario_limit' using errcode = 'P0001';
  end if;
  if p_duplicate_id is not null then
    select v.* into snapshot from public.scenario_versions v
      join public.scenarios s on s.id = v.scenario_id
      where s.id = p_duplicate_id and s.owner_id = p_owner order by v.version desc limit 1;
    if not found then return null; end if;
    p_input := snapshot.input;
    p_output := snapshot.output;
    p_engine := snapshot.engine_version;
    p_tariff := snapshot.tariff_preset_version;
    p_mode := snapshot.data_mode;
  end if;
  insert into public.scenarios (owner_id,title,location_label)
    values (p_owner,p_title,p_input->>'location') returning id into new_id;
  insert into public.scenario_versions (scenario_id,version,input,output,engine_version,tariff_preset_version,data_mode)
    values (new_id,1,p_input,p_output,p_engine,p_tariff,p_mode);
  return new_id;
end;
$$;
revoke execute on function public.ss_create_scenario(uuid,text,jsonb,jsonb,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.ss_create_scenario(uuid,text,jsonb,jsonb,text,text,text,uuid) to service_role;

create function public.ss_update_scenario(
  p_owner uuid, p_id uuid, p_title text default null, p_input jsonb default null,
  p_output jsonb default null, p_engine text default null, p_tariff text default null, p_mode text default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  next_version int;
begin
  perform 1 from public.scenarios where id = p_id and owner_id = p_owner for update;
  if not found then return null; end if;
  if p_input is not null then
    select max(v.version) + 1 into next_version from public.scenario_versions v where v.scenario_id = p_id;
    if next_version > 100 then
      raise exception 'ss_version_limit' using errcode = 'P0001';
    end if;
    insert into public.scenario_versions (scenario_id,version,input,output,engine_version,tariff_preset_version,data_mode)
      values (p_id,next_version,p_input,p_output,p_engine,p_tariff,p_mode);
  end if;
  update public.scenarios set title = coalesce(p_title,title),
    location_label = coalesce(p_input->>'location',location_label), updated_at = now()
    where id = p_id and owner_id = p_owner;
  return p_id;
end;
$$;
revoke execute on function public.ss_update_scenario(uuid,uuid,text,jsonb,jsonb,text,text,text) from public, anon, authenticated;
grant execute on function public.ss_update_scenario(uuid,uuid,text,jsonb,jsonb,text,text,text) to service_role;
