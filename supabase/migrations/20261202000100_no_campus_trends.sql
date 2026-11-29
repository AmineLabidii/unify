-- No campus trends. The brief allowed anonymous weekly averages for admins, behind a flag, and
-- the health core built them (campus_wellbeing(), off unless the care team turned on
-- care_settings.share_aggregates). The owner said no on 2026-11-28: admins never see health
-- numbers, not even anonymous ones. This removes the function, the switch, and the switch's
-- parameter in update_care_service(). Nothing else about health changes.

drop function if exists public.campus_wellbeing();

-- The six-argument version took the switch. Drop it first, so no caller can still pass one.
drop function if exists public.update_care_service(text, text, text, text, text, boolean);

alter table public.care_settings drop column if exists share_aggregates;

comment on table public.care_settings is
  'The university''s well-being service as students see it ("Need to talk?"). Psychologists edit it through update_care_service().';

-- The rule and the service details, for the care team's settings screen.
create or replace function public.get_care_settings() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  t  public.burnout_thresholds;
  s  public.care_settings;
begin
  if not app.has_role('psychologist') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into t from public.burnout_thresholds where university_id = app.my_university();
  select * into s from public.care_settings where university_id = app.my_university();
  return jsonb_build_object(
    'thresholds', app.thresholds_json(t),
    'thresholds_updated_by', app.person_name(t.updated_by),
    'service', jsonb_build_object('name', s.service_name, 'place', s.place, 'hours', s.hours,
                                  'email', s.contact_email, 'phone', s.contact_phone)
  );
end $$;

create function public.update_care_service(
  p_name text, p_place text, p_hours text, p_email text, p_phone text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_university  uuid := app.my_university();
begin
  if not app.has_role('psychologist') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  begin
    update public.care_settings set
      service_name = nullif(btrim(p_name), ''),
      place = nullif(btrim(p_place), ''),
      hours = nullif(btrim(p_hours), ''),
      contact_email = lower(nullif(btrim(p_email), '')),
      contact_phone = nullif(btrim(p_phone), ''),
      updated_by = app.uid(), updated_at = now()
    where university_id = v_university;
  exception when check_violation then
    raise exception 'invalid_input' using errcode = 'P0001';
  end;
  perform app.care_log('service.updated', v_university, null, null);
  return public.get_care_settings();
end $$;

revoke all on function public.update_care_service(text, text, text, text, text) from public, anon;
grant execute on function public.update_care_service(text, text, text, text, text) to authenticated;
