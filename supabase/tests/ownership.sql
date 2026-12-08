-- Run after migrations + seed, using a privileged local test connection.
-- All fixtures are rolled back; do not run against a production project.
begin;
insert into auth.users (id) values
('00000000-0000-4000-8000-000000000031'), ('00000000-0000-4000-8000-000000000032');
insert into public.admin_memberships(user_id) values ('00000000-0000-4000-8000-000000000032');
insert into public.tariff_presets(label,applicability,import_rate,export_rate,effective_date,version)
values ('Hidden draft','Test only',6,2.5,'2026-01-01','private-test-draft');

set local role service_role;
select set_config('suryasight.test_id', public.ss_create_scenario(
  '00000000-0000-4000-8000-000000000031','Original','{"location":"Khordha"}','{"net":10}',
  'engine-old','tariff-old','Synthetic demo')::text, true);
do $$
declare
  sid uuid := current_setting('suryasight.test_id')::uuid;
  owner_id uuid := '00000000-0000-4000-8000-000000000031';
  other_id uuid := '00000000-0000-4000-8000-000000000032';
  duplicate uuid;
begin
  if public.ss_update_scenario(other_id,sid,'Cross-account edit') is not null then raise exception 'cross-account edit'; end if;
  if public.ss_create_scenario(other_id,'Cross-account copy',p_duplicate_id => sid) is not null then raise exception 'cross-account duplication'; end if;
  if public.ss_update_scenario(owner_id,sid,'Updated','{"location":"Puri"}','{"net":20}',
      'engine-new','tariff-new','Synthetic demo') is distinct from sid then raise exception 'version update failed'; end if;
  if (select count(*) from public.scenario_versions where scenario_id=sid) <> 2 then raise exception 'latest update overwrote original'; end if;
  if (select output->>'net' from public.scenario_versions where scenario_id=sid and version=1) is distinct from '10' then raise exception 'old snapshot lost'; end if;
  duplicate := public.ss_create_scenario(owner_id,'Copy',p_duplicate_id => sid);
  if (select engine_version from public.scenario_versions where scenario_id=duplicate and version=1) is distinct from 'engine-new' then raise exception 'duplicate recalculated or lost metadata'; end if;
end $$;
reset role;

set local role anon;
do $$
begin
  if not exists (select 1 from public.tariff_presets where version='illustrative-1') then raise exception 'fixture preset unavailable to guest'; end if;
  if exists (select 1 from public.tariff_presets where version='private-test-draft') then raise exception 'draft leaked'; end if;
  begin
    perform * from public.ss_read_scenarios();
    raise exception 'anonymous read should be denied';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000031',true);
insert into public.profiles(id, display_name, preferred_language)
values ('00000000-0000-4000-8000-000000000031','Test Profile','or');
do $$
declare sid uuid := current_setting('suryasight.test_id')::uuid;
begin
  if (select count(*) from public.ss_read_scenarios(sid,true)) <> 1 then raise exception 'owner read failed'; end if;
  if (select jsonb_array_length(x->'versions') from public.ss_read_scenarios(sid,true) x) <> 2 then raise exception 'history failed'; end if;
  if exists (select 1 from public.admin_memberships) then raise exception 'admin membership leaked'; end if;
  begin
    insert into public.admin_memberships(user_id) values ('00000000-0000-4000-8000-000000000031');
    raise exception 'self-grant should be denied';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.tariff_presets set status='published', published_at=now() where version='private-test-draft';
    raise exception 'regular user preset publication should be denied';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.scenario_versions set output='{"forged":true}' where scenario_id=sid;
    raise exception 'untrusted snapshot update should be denied';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000032',true);
do $$
declare sid uuid := current_setting('suryasight.test_id')::uuid;
begin
  if exists (select * from public.ss_read_scenarios(sid,true)) then raise exception 'cross-account read'; end if;
  if exists (select 1 from public.scenario_versions where scenario_id=sid) then raise exception 'snapshot leaked'; end if;
  if exists (select 1 from public.profiles) then raise exception 'cross-account profile leaked'; end if;
  if not exists (select 1 from public.admin_memberships) then raise exception 'actual admin membership missing'; end if;
  begin
    delete from public.scenarios where id=sid;
    raise exception 'cross-account delete should be denied';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
rollback;
