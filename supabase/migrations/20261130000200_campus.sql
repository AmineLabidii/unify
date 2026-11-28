-- Unify · campus: lost and found, maintenance reports (milestone 4)
--
-- Lost and found is a shared board for one university: anyone signed in posts what they lost or
-- found, with where it is kept or how to get in touch; the poster marks it resolved. Admins can
-- remove a post (audited).
-- Maintenance reports go from a student (or staff member) to the administration: the reporter
-- sees their own reports and their status; admins of the university see all of them and move
-- them along with a short note (audited).


create table public.lost_items (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null default app.my_university() references public.universities (id) on delete cascade,
  reporter_id    text not null default app.uid() references public.user_profiles (id) on delete cascade,
  kind           text not null check (kind in ('lost', 'found')),
  title          text not null check (length(btrim(title)) between 2 and 120),
  description    text check (description is null or length(description) <= 1000),
  place          text check (place is null or length(place) <= 200),
  contact        text check (contact is null or length(contact) <= 200),
  status         text not null default 'open' check (status in ('open', 'resolved')),
  resolved_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index lost_items_board_idx on public.lost_items (university_id, status, created_at desc);

create trigger lost_items_touch
  before update on public.lost_items
  for each row execute function app.touch_updated_at();

create table public.maintenance_reports (
  id             uuid primary key default gen_random_uuid(),
  university_id  uuid not null default app.my_university() references public.universities (id) on delete cascade,
  reporter_id    text not null default app.uid() references public.user_profiles (id) on delete cascade,
  category       text not null check (category in ('electricity', 'plumbing', 'it', 'furniture', 'cleaning', 'heating', 'safety', 'other')),
  place          text not null check (length(btrim(place)) between 2 and 200),
  description    text not null check (length(btrim(description)) between 1 and 1000),
  status         text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  staff_note     text check (staff_note is null or length(staff_note) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  resolved_at    timestamptz
);
create index maintenance_reports_queue_idx on public.maintenance_reports (university_id, status, created_at desc);
create index maintenance_reports_reporter_idx on public.maintenance_reports (reporter_id, created_at desc);

create trigger maintenance_reports_touch
  before update on public.maintenance_reports
  for each row execute function app.touch_updated_at();


-- ─── API ──────────────────────────────────────────────────────────────────────

-- Admins move a report along (open → in progress → resolved, or closed) with a short note the
-- reporter can read.
create function public.update_report_status(p_id uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_report public.maintenance_reports;
begin
  select * into v_report from public.maintenance_reports where id = p_id for update;
  if not found or not (app.has_role('admin') and v_report.university_id = app.my_university()) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if p_status not in ('open', 'in_progress', 'resolved', 'closed')
     or (p_note is not null and length(p_note) > 500) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  update public.maintenance_reports
     set status = p_status,
         staff_note = coalesce(nullif(btrim(p_note), ''), staff_note),
         resolved_at = case when p_status in ('resolved', 'closed') then coalesce(resolved_at, now()) else null end
   where id = p_id;
  perform app.audit('report.status_changed', 'maintenance_report', p_id::text, v_report.university_id,
                    jsonb_build_object('from', v_report.status, 'to', p_status, 'category', v_report.category));
end $$;

-- Admins remove a lost-and-found post that doesn't belong on the board.
create function public.remove_lost_item(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_item public.lost_items;
begin
  select * into v_item from public.lost_items where id = p_id for update;
  if not found or not app.can_manage(v_item.university_id) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if nullif(btrim(p_reason), '') is null then
    raise exception 'note_required' using errcode = 'P0001';
  end if;
  delete from public.lost_items where id = p_id;
  perform app.audit('lost_item.removed', 'lost_item', p_id::text, v_item.university_id,
                    jsonb_build_object('title', v_item.title, 'reason', btrim(p_reason)));
end $$;


-- ─── Grants and row-level security ────────────────────────────────────────────

alter table public.lost_items enable row level security;
alter table public.maintenance_reports enable row level security;

revoke all on public.lost_items, public.maintenance_reports from anon, authenticated;
grant select, insert, delete on public.lost_items to authenticated;
grant update (title, description, place, contact, status, resolved_at) on public.lost_items to authenticated;
grant select, insert, delete on public.maintenance_reports to authenticated;

create policy "Members read their university's board"
  on public.lost_items for select to authenticated
  using (university_id = app.my_university() and (status = 'open' or reporter_id = app.uid() or app.has_role('admin')));
create policy "Members post to their university's board"
  on public.lost_items for insert to authenticated
  with check (reporter_id = app.uid() and university_id = app.my_university() and status = 'open');
create policy "Posters edit their own items"
  on public.lost_items for update to authenticated
  using (reporter_id = app.uid() and app.my_role() is not null)
  with check (reporter_id = app.uid());
create policy "Posters delete their own items"
  on public.lost_items for delete to authenticated
  using (reporter_id = app.uid() and app.my_role() is not null);

create policy "Reporters read their own reports"
  on public.maintenance_reports for select to authenticated
  using (reporter_id = app.uid() and app.my_role() is not null);
create policy "Admins read their university's reports"
  on public.maintenance_reports for select to authenticated
  using (app.has_role('admin') and university_id = app.my_university());
create policy "Members report problems at their university"
  on public.maintenance_reports for insert to authenticated
  with check (reporter_id = app.uid() and university_id = app.my_university()
              and status = 'open' and staff_note is null and resolved_at is null);
create policy "Reporters withdraw an open report"
  on public.maintenance_reports for delete to authenticated
  using (reporter_id = app.uid() and status = 'open' and app.my_role() is not null);

revoke all on function public.update_report_status(uuid, text, text) from public, anon;
grant execute on function public.update_report_status(uuid, text, text) to authenticated;
revoke all on function public.remove_lost_item(uuid, text) from public, anon;
grant execute on function public.remove_lost_item(uuid, text) to authenticated;
