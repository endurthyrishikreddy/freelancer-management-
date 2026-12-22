-- Client Change Hub: initial schema, RLS, storage, realtime

-- ===== Enums =====
create type user_role as enum ('client', 'team');
create type request_status as enum ('draft','submitted','in_review','decided','accepted','withdrawn');
create type decision_type as enum ('approved','approved_with_changes','later_phase','not_feasible');
create type milestone_status as enum ('todo','in_progress','done');

-- ===== Tables =====
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'client',
  full_name text,
  created_at timestamptz not null default now()
);

create table projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  client_id uuid not null references profiles(id),
  start_date date,
  target_date date,
  created_at timestamptz not null default now()
);

create table milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  title text not null,
  details text,
  status milestone_status not null default 'todo',
  due_date date,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table change_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  created_by uuid not null references profiles(id),
  status request_status not null default 'draft',
  -- what the client gave us
  original_text text,
  voice_path text,            -- path inside bucket voice-notes
  transcript text,
  -- AI structured version (client confirms before submit)
  title text,
  ai_summary text,
  ai_what text,
  ai_why text,
  ai_questions jsonb not null default '[]',
  client_answers jsonb not null default '[]',
  -- team side
  decision decision_type,
  decision_reason text,
  estimated_days int,
  timeline_impact_days int,
  cost_impact numeric(12,2),
  decided_by uuid references profiles(id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on change_requests(project_id, status);

-- Internal team notes and AI feasibility drafts. Clients can never read this table.
create table team_notes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references change_requests(id) on delete cascade,
  feasibility_draft jsonb,     -- AI draft: affected areas, effort, risks
  internal_note text,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);

create table attachments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references change_requests(id) on delete cascade,
  path text not null,
  kind text not null default 'image',
  created_at timestamptz not null default now()
);

create table comments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references change_requests(id) on delete cascade,
  author_id uuid not null references profiles(id),
  body text not null,
  created_at timestamptz not null default now()
);
create index on comments(request_id, created_at);

create table change_log (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  request_id uuid not null references change_requests(id),
  summary text not null,
  timeline_impact_days int not null default 0,
  cost_impact numeric(12,2),
  created_at timestamptz not null default now()
);

-- ===== Helper functions (security definer so RLS policies stay simple) =====
create or replace function is_team() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'team');
$$;

create or replace function is_project_client(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from projects where id = pid and client_id = auth.uid());
$$;

create or replace function can_access_project(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_team() or is_project_client(pid);
$$;

create or replace function can_access_request(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from change_requests r where r.id = rid and can_access_project(r.project_id)
  );
$$;

-- ===== updated_at trigger =====
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger trg_cr_updated before update on change_requests
  for each row execute function touch_updated_at();

-- ===== Auto-create profile on signup =====
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, role, full_name)
  values (new.id, 'client', coalesce(new.raw_user_meta_data->>'full_name', new.email));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();
-- To make a team member: update profiles set role = 'team' where id = '<uuid>';

-- ===== Row Level Security =====
alter table profiles        enable row level security;
alter table projects        enable row level security;
alter table milestones      enable row level security;
alter table change_requests enable row level security;
alter table attachments     enable row level security;
alter table team_notes      enable row level security;
alter table comments        enable row level security;
alter table change_log      enable row level security;

-- profiles
create policy "read own or team reads all" on profiles for select
  using (id = auth.uid() or is_team());
create policy "update own name" on profiles for update
  using (id = auth.uid()) with check (id = auth.uid() and role = (select role from profiles where id = auth.uid()));

-- projects
create policy "team all projects" on projects for all using (is_team()) with check (is_team());
create policy "client reads own project" on projects for select using (client_id = auth.uid());

-- milestones
create policy "read milestones" on milestones for select using (can_access_project(project_id));
create policy "team writes milestones" on milestones for all using (is_team()) with check (is_team());

-- change_requests
create policy "read requests" on change_requests for select using (
  is_team() or (
    is_project_client(project_id) and created_by = auth.uid()
  )
);
create policy "client creates request" on change_requests for insert with check (
  is_project_client(project_id) and created_by = auth.uid() and status in ('draft','submitted')
);
-- Client may edit only own DRAFTS, or withdraw before a decision. Accept/discuss goes through client_respond().
create policy "client edits own draft" on change_requests for update
  using (created_by = auth.uid() and is_project_client(project_id) and status in ('draft','submitted'))
  with check (created_by = auth.uid() and status in ('draft','submitted','withdrawn')
              and decision is null);
create policy "team updates requests" on change_requests for update using (is_team()) with check (is_team());

-- Team must only write decision fields at the moment of publishing (status -> 'decided'),
-- because clients can read these columns on their own requests.
create policy "team only team_notes" on team_notes for all using (is_team()) with check (is_team());

-- attachments
create policy "read attachments" on attachments for select using (can_access_request(request_id));
create policy "add attachments" on attachments for insert with check (can_access_request(request_id));

-- comments
create policy "read comments" on comments for select using (can_access_request(request_id));
create policy "add comments" on comments for insert with check (author_id = auth.uid() and can_access_request(request_id));

-- change_log
create policy "read change log" on change_log for select using (can_access_project(project_id));
create policy "team writes change log" on change_log for insert with check (is_team());

-- ===== Client response: accept or discuss =====
create or replace function client_respond(p_request uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
declare r change_requests%rowtype;
begin
  select * into r from change_requests where id = p_request;
  if not found then raise exception 'Request not found'; end if;
  if not is_project_client(r.project_id) then raise exception 'Not allowed'; end if;
  if r.status <> 'decided' then raise exception 'Request is not waiting for your answer'; end if;

  if p_action = 'accept' then
    update change_requests set status = 'accepted' where id = p_request;
    if r.decision in ('approved','approved_with_changes') then
      insert into change_log (project_id, request_id, summary, timeline_impact_days, cost_impact)
      values (r.project_id, r.id, coalesce(r.title, r.ai_summary), coalesce(r.timeline_impact_days,0), r.cost_impact);
      update projects set target_date = target_date + coalesce(r.timeline_impact_days,0)
       where id = r.project_id and target_date is not null;
    end if;
  elsif p_action = 'discuss' then
    update change_requests set status = 'in_review' where id = p_request;
  else
    raise exception 'Unknown action';
  end if;
end $$;
grant execute on function client_respond(uuid, text) to authenticated;

-- ===== Storage: private bucket for voice notes and screenshots =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('voice-notes', 'voice-notes', false, 26214400,
        array['audio/webm','audio/mp4','audio/mpeg','audio/ogg','audio/wav','image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;

-- Path convention: <project_id>/<request_id>/<filename>
create policy "read own project files" on storage.objects for select to authenticated
  using (bucket_id = 'voice-notes' and can_access_project(((storage.foldername(name))[1])::uuid));
create policy "upload to own project" on storage.objects for insert to authenticated
  with check (bucket_id = 'voice-notes' and can_access_project(((storage.foldername(name))[1])::uuid));
create policy "delete own project files" on storage.objects for delete to authenticated
  using (bucket_id = 'voice-notes' and is_team());

-- ===== Realtime =====
-- postgres_changes respects RLS, so each user only receives rows they can read.
alter publication supabase_realtime add table change_requests, comments, change_log, milestones;
alter table change_requests replica identity full;
