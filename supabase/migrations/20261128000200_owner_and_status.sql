-- Unify · owner tools and account status (milestone 2)
--
-- The owner adds universities and their email domains. Admins (and the owner) can pause,
-- reactivate or close accounts, always with a reason. Admins can't act on other admins;
-- only the owner can. Closing an account is final. Every change is audited.

-- ─── Universities and domains (owner only) ────────────────────────────────────

create function public.create_university(p_slug text, p_name text, p_short_name text default null)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not app.has_role('owner') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  begin
    insert into public.universities (slug, name, short_name)
    values (lower(btrim(coalesce(p_slug, ''))), btrim(coalesce(p_name, '')),
            nullif(btrim(coalesce(p_short_name, '')), ''))
    returning id into v_id;
  exception
    when unique_violation then raise exception 'slug_taken' using errcode = 'P0001';
    when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
  end;
  perform app.audit('university.created', 'university', v_id::text, v_id,
                    jsonb_build_object('name', btrim(p_name)));
  return v_id;
end $$;

create function public.add_university_domain(p_university_id uuid, p_domain text, p_kind text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_domain text := lower(btrim(regexp_replace(coalesce(p_domain, ''), '^@', '')));
begin
  if not app.has_role('owner') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_kind not in ('student', 'staff') then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  begin
    insert into public.university_domains (domain, university_id, kind)
    values (v_domain, p_university_id, p_kind);
  exception
    when unique_violation then raise exception 'domain_taken' using errcode = 'P0001';
    when check_violation then raise exception 'invalid_input' using errcode = 'P0001';
    when foreign_key_violation then raise exception 'university_not_found' using errcode = 'P0001';
  end;
  perform app.audit('university.domain_added', 'university', p_university_id::text, p_university_id,
                    jsonb_build_object('domain', v_domain, 'kind', p_kind));
end $$;

create function public.remove_university_domain(p_domain text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.university_domains;
begin
  if not app.has_role('owner') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  delete from public.university_domains where domain = lower(btrim(p_domain)) returning * into v_row;
  if not found then
    raise exception 'domain_not_found' using errcode = 'P0001';
  end if;
  perform app.audit('university.domain_removed', 'university', v_row.university_id::text,
                    v_row.university_id, jsonb_build_object('domain', v_row.domain, 'kind', v_row.kind));
end $$;

-- Every university with its domains and a head count, for the owner console.
create function public.list_universities_with_domains() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app.has_role('owner') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', u.id,
      'slug', u.slug,
      'name', u.name,
      'short_name', u.short_name,
      'domains', coalesce((
        select jsonb_agg(jsonb_build_object('domain', d.domain, 'kind', d.kind) order by d.kind, d.domain)
        from public.university_domains d where d.university_id = u.id), '[]'::jsonb),
      'admins', (select count(*) from public.user_profiles p
                  where p.university_id = u.id and p.role = 'admin' and p.status = 'active'),
      'students', (select count(*) from public.user_profiles p
                    where p.university_id = u.id and p.role = 'student')
    ) order by u.name)
    from public.universities u), '[]'::jsonb);
end $$;

-- ─── Account status ───────────────────────────────────────────────────────────

-- Pause (suspended), resume (active) or close (revoked) an account. A reason is required and
-- recorded. RLS already shuts out non-active accounts everywhere: app.my_role() is null.
create function public.set_account_status(
  p_user_id text,
  p_status  public.account_status,
  p_reason  text
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_target public.user_profiles;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  select * into v_target from public.user_profiles where id = p_user_id for update;
  if not found then
    raise exception 'account_not_found' using errcode = 'P0001';
  end if;
  if p_user_id = app.uid() then
    raise exception 'not_yourself' using errcode = 'P0001';
  end if;
  if v_target.role = 'owner' or not (
       app.has_role('owner')
       or (app.has_role('admin')
           and v_target.university_id = app.my_university()
           and v_target.role <> 'admin')) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_status = 'pending' then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;
  if v_target.status = 'revoked' then
    raise exception 'account_closed' using errcode = 'P0001';
  end if;
  if v_reason is null then
    raise exception 'note_required' using errcode = 'P0001';
  end if;

  update public.user_profiles set status = p_status where id = p_user_id;

  perform app.audit(
    case p_status when 'active' then 'account.reactivated'
                  when 'suspended' then 'account.suspended'
                  else 'account.closed' end,
    'user_profile', p_user_id, v_target.university_id,
    jsonb_build_object('reason', v_reason, 'role', v_target.role, 'email', v_target.email));
end $$;

revoke all on function public.create_university(text, text, text) from public, anon;
grant execute on function public.create_university(text, text, text) to authenticated;
revoke all on function public.add_university_domain(uuid, text, text) from public, anon;
grant execute on function public.add_university_domain(uuid, text, text) to authenticated;
revoke all on function public.remove_university_domain(text) from public, anon;
grant execute on function public.remove_university_domain(text) to authenticated;
revoke all on function public.list_universities_with_domains() from public, anon;
grant execute on function public.list_universities_with_domains() to authenticated;
revoke all on function public.set_account_status(text, public.account_status, text) from public, anon;
grant execute on function public.set_account_status(text, public.account_status, text) to authenticated;
