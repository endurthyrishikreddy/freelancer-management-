-- Client Change Hub: meeting requests (spec: docs/superpowers/specs/2026-12-22-meeting-requests-design.md)
-- See spec §3. Enum, tables, guard trigger, RLS, client RPCs, realtime.
create type meeting_status as enum ('requested','times_offered','confirmed','done','cancelled');

create table meeting_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  created_by uuid not null references profiles(id),
  topic text not null check (char_length(btrim(topic)) between 1 and 1000),
  urgent boolean not null default false,
  time_preference text not null default 'any' check (time_preference in ('morning','afternoon','any')),
  change_request_id uuid references change_requests(id) on delete set null,
  status meeting_status not null default 'requested',
  respond_by timestamptz,
  client_note text check (client_note is null or char_length(client_note) <= 1000),
  meeting_link text check (meeting_link is null or char_length(meeting_link) <= 500),
  confirmed_slot_id uuid,
  outcome_notes text check (outcome_notes is null or char_length(outcome_notes) <= 4000),
  cancelled_by uuid references profiles(id),
  cancel_reason text check (cancel_reason is null or char_length(cancel_reason) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on meeting_requests(project_id, status);

create table meeting_slots (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meeting_requests(id) on delete cascade,
  start_at timestamptz not null,
  duration_minutes int not null default 30 check (duration_minutes between 15 and 240),
  created_at timestamptz not null default now()
);
create index on meeting_slots(meeting_id, start_at);

alter table meeting_requests add constraint meeting_requests_confirmed_slot_id_fkey
  foreign key (confirmed_slot_id) references meeting_slots(id) on delete set null;

create trigger trg_meeting_updated before update on meeting_requests
  for each row execute function touch_updated_at();

create or replace function can_access_meeting(mid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from meeting_requests m where m.id = mid and can_access_project(m.project_id));
$$;

-- Clients may only set topic / urgent / time_preference / change_request_id on insert.
create or replace function guard_meeting_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_team() then
    new.status := 'requested';
    new.meeting_link := null;
    new.confirmed_slot_id := null;
    new.outcome_notes := null;
    new.cancelled_by := null;
    new.cancel_reason := null;
    new.client_note := null;
  end if;
  new.respond_by := case when new.urgent then now() + interval '24 hours' else null end;
  if new.change_request_id is not null and not exists (
    select 1 from change_requests r
    where r.id = new.change_request_id and r.project_id = new.project_id
  ) then
    raise exception 'Linked request belongs to another project';
  end if;
  return new;
end $$;
create trigger trg_meeting_guard_insert before insert on meeting_requests
  for each row execute function guard_meeting_insert();

alter table meeting_requests enable row level security;
alter table meeting_slots enable row level security;

create policy "read meetings" on meeting_requests for select using (can_access_project(project_id));
create policy "client requests meeting" on meeting_requests for insert with check (
  is_project_client(project_id) and created_by = auth.uid() and status = 'requested'
);
-- No client update/delete policy: client changes go through the functions below.
create policy "team manages meetings" on meeting_requests for all using (is_team()) with check (is_team());

create policy "read meeting slots" on meeting_slots for select using (can_access_meeting(meeting_id));
create policy "team manages slots" on meeting_slots for all using (is_team()) with check (is_team());

create or replace function client_pick_meeting_slot(p_meeting uuid, p_slot uuid)
returns void language plpgsql security definer set search_path = public as $$
declare m meeting_requests%rowtype;
begin
  select * into m from meeting_requests where id = p_meeting for update;
  if not found then raise exception 'Meeting not found'; end if;
  if not is_project_client(m.project_id) then raise exception 'Not allowed'; end if;
  if m.status = 'confirmed' then raise exception 'Meeting already confirmed'; end if;
  if m.status <> 'times_offered' then raise exception 'Meeting is not waiting for your choice'; end if;
  if not exists (select 1 from meeting_slots s where s.id = p_slot and s.meeting_id = p_meeting) then
    raise exception 'Those times changed';
  end if;
  if exists (select 1 from meeting_slots s where s.id = p_slot and s.start_at <= now()) then
    raise exception 'That time has already passed';
  end if;
  update meeting_requests
     set status = 'confirmed', confirmed_slot_id = p_slot, client_note = null
   where id = p_meeting;
end $$;
grant execute on function client_pick_meeting_slot(uuid, uuid) to authenticated;

create or replace function client_meeting_action(p_meeting uuid, p_action text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  m meeting_requests%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into m from meeting_requests where id = p_meeting for update;
  if not found then raise exception 'Meeting not found'; end if;
  if not is_project_client(m.project_id) then raise exception 'Not allowed'; end if;
  if v_note is null then raise exception 'Please add a short note'; end if;
  if char_length(v_note) > 1000 then raise exception 'Note is too long'; end if;

  if p_action = 'none_work' then
    if m.status <> 'times_offered' then raise exception 'Meeting is not waiting for your choice'; end if;
    delete from meeting_slots where meeting_id = p_meeting;
    update meeting_requests
       set status = 'requested', client_note = v_note,
           respond_by = case when m.urgent then now() + interval '24 hours' else null end
     where id = p_meeting;
  elsif p_action = 'reschedule' then
    if m.status <> 'confirmed' then raise exception 'Only confirmed meetings can be rescheduled'; end if;
    update meeting_requests
       set status = 'requested', client_note = v_note, confirmed_slot_id = null,
           respond_by = case when m.urgent then now() + interval '24 hours' else null end
     where id = p_meeting;
    delete from meeting_slots where meeting_id = p_meeting;
  elsif p_action = 'cancel' then
    if m.status not in ('requested','times_offered','confirmed') then
      raise exception 'This meeting can no longer be cancelled';
    end if;
    update meeting_requests
       set status = 'cancelled', cancelled_by = auth.uid(), cancel_reason = v_note
     where id = p_meeting;
  else
    raise exception 'Unknown action';
  end if;
end $$;
grant execute on function client_meeting_action(uuid, text, text) to authenticated;

alter publication supabase_realtime add table meeting_requests;
alter table meeting_requests replica identity full;
