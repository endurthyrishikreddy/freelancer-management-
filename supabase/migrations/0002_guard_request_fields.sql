-- Client Change Hub: protect team-only columns on change_requests.
--
-- RLS lets a client update their own draft/submitted request, but RLS cannot restrict
-- which COLUMNS change. Without this trigger a client could write estimated_days,
-- timeline_impact_days, cost_impact etc. on their own draft. Team-only fields may only be
-- written by team members (or by trusted server code with no user, e.g. the SQL editor).
-- client_respond() only changes status, so it is unaffected.

create or replace function guard_change_request_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or is_team() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.decision is not null
       or new.decision_reason is not null
       or new.estimated_days is not null
       or new.timeline_impact_days is not null
       or new.cost_impact is not null
       or new.decided_by is not null
       or new.decided_at is not null then
      raise exception 'Only the team can set decision fields';
    end if;
    return new;
  end if;

  if new.decision is distinct from old.decision
     or new.decision_reason is distinct from old.decision_reason
     or new.estimated_days is distinct from old.estimated_days
     or new.timeline_impact_days is distinct from old.timeline_impact_days
     or new.cost_impact is distinct from old.cost_impact
     or new.decided_by is distinct from old.decided_by
     or new.decided_at is distinct from old.decided_at
     or new.project_id is distinct from old.project_id
     or new.created_by is distinct from old.created_by then
    raise exception 'Only the team can change these fields';
  end if;

  return new;
end $$;

create trigger trg_cr_guard_fields
  before insert or update on change_requests
  for each row execute function guard_change_request_fields();

-- Comments need live updates on the request page; make sure deletes/updates carry full rows too.
alter table comments replica identity full;
