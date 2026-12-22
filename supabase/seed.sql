-- Client Change Hub: development seed data
-- Local Supabase: runs automatically on `npx supabase db reset`
-- Hosted Supabase: sign up once with your team and client emails via /login,
-- then promote the team profile and create your first project:
--   update profiles set role = 'team' where id = '<team-user-uuid>';
--   insert into projects (name, description, client_id, start_date, target_date)
--   values ('Website Redesign', 'Marketing site and booking flow.', '<client-user-uuid>', current_date, current_date + 30);

do $$
declare
  v_team_id uuid := '11111111-1111-1111-1111-111111111111';
  v_client_id uuid := '22222222-2222-2222-2222-222222222222';
  v_project_id uuid := '33333333-3333-3333-3333-333333333333';
begin
  -- Create auth users only if those emails do not already exist
  if not exists (select 1 from auth.users where email = 'team@example.com') then
    insert into auth.users (
      id,
      instance_id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at
    )
    values (
      v_team_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'team@example.com',
      '',
      now(),
      '{"provider":"email","providers":["email"]}',
      '{"full_name":"Alex (Team)"}',
      now(),
      now()
    )
    on conflict (id) do nothing;
  else
    select id into v_team_id from auth.users where email = 'team@example.com' limit 1;
  end if;

  if not exists (select 1 from auth.users where email = 'client@example.com') then
    insert into auth.users (
      id,
      instance_id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at
    )
    values (
      v_client_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      'client@example.com',
      '',
      now(),
      '{"provider":"email","providers":["email"]}',
      '{"full_name":"Sam (Client)"}',
      now(),
      now()
    )
    on conflict (id) do nothing;
  else
    select id into v_client_id from auth.users where email = 'client@example.com' limit 1;
  end if;

  update profiles
  set role = 'team', full_name = 'Alex (Team)'
  where id = v_team_id;

  update profiles
  set role = 'client', full_name = 'Sam (Client)'
  where id = v_client_id;

  insert into projects (id, name, description, client_id, start_date, target_date)
  values (
    v_project_id,
    'Bakery Online Store',
    'Custom cake ordering site with pickup scheduling.',
    v_client_id,
    current_date - 14,
    current_date + 21
  )
  on conflict (id) do nothing;

  insert into milestones (id, project_id, title, details, status, due_date, sort_order)
  values
    ('55555555-5555-5555-5555-555555555551', v_project_id, 'Design look and colors', 'Homepage layout, logo placement, and mobile navigation.', 'done', current_date - 7, 1),
    ('55555555-5555-5555-5555-555555555552', v_project_id, 'Cake menu and photos', 'Product pages with flavors, sizes, and pricing.', 'in_progress', current_date + 3, 2),
    ('55555555-5555-5555-5555-555555555553', v_project_id, 'Pickup date chooser', 'Calendar picker for bakery pickup times.', 'todo', current_date + 12, 3),
    ('55555555-5555-5555-5555-555555555554', v_project_id, 'Launch and final check', 'Connect domain name and test live orders.', 'todo', current_date + 21, 4)
  on conflict (id) do nothing;

  insert into change_requests (
    id,
    project_id,
    created_by,
    status,
    original_text,
    title,
    ai_summary,
    ai_what,
    ai_why
  )
  values
    (
      '44444444-4444-4444-4444-444444444441',
      v_project_id,
      v_client_id,
      'submitted',
      'Can we add a gift message box at checkout so people can write a birthday note?',
      'Add a gift message box at checkout',
      'You want customers to type a short birthday or gift note when ordering a cake.',
      'A text box on the order form for a short gift note.',
      'Customers often buy cakes as gifts and ask to include a note.'
    ),
    (
      '44444444-4444-4444-4444-444444444442',
      v_project_id,
      v_client_id,
      'in_review',
      'Please add an Instagram link in the footer so visitors can see our daily bakes.',
      'Add Instagram link in footer',
      'You want a link to your Instagram page at the bottom of every page.',
      'An Instagram icon and link in the site footer.',
      'Visitors can see fresh cake photos and follow the bakery.'
    )
  on conflict (id) do nothing;
end $$;
