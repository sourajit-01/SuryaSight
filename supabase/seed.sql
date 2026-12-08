-- Synthetic example only, not an Odisha utility tariff.
insert into public.tariff_presets
(label,region,import_rate,export_rate,source_url,applicability,effective_date,version,status,is_demo,published_at)
values
('Illustrative flat-rate example','Odisha (demo)',6,2.50,null,'Synthetic comparison only; not an actual bill or applicable tariff.',
 '2026-01-01','illustrative-1','published',true,now())
on conflict (version) do nothing;
