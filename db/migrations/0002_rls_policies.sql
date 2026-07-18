-- Forma — Row Level Security
-- Model: every table is scoped through `users.auth_user_id = auth.uid()`.
-- Helper functions resolve the caller's app-level identity/role/team once
-- per statement so policies stay simple and are cheap to evaluate.

-- =========================================================================
-- HELPERS
-- =========================================================================
create or replace function auth_app_user_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from users where auth_user_id = auth.uid();
$$;

create or replace function auth_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from users where auth_user_id = auth.uid();
$$;

create or replace function auth_trainer_profile_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from trainer_profiles where user_id = auth_app_user_id();
$$;

create or replace function auth_client_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from clients where user_id = auth_app_user_id();
$$;

create or replace function auth_team_id() returns uuid
language sql stable security definer set search_path = public as $$
  select team_id from trainer_profiles where user_id = auth_app_user_id();
$$;

-- A gym_admin (or assistant coach with permission) can see clients belonging
-- to any trainer on their team, not just their own.
create or replace function auth_team_trainer_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select tp.id from trainer_profiles tp
  join team_members tm on tm.team_id = tp.team_id
  where tm.user_id = auth_app_user_id();
$$;

-- =========================================================================
-- ENABLE RLS
-- =========================================================================
alter table users enable row level security;
alter table teams enable row level security;
alter table team_members enable row level security;
alter table trainer_profiles enable row level security;
alter table clients enable row level security;
alter table client_notes enable row level security;
alter table client_files enable row level security;
alter table exercises enable row level security;
alter table programs enable row level security;
alter table workouts enable row level security;
alter table workout_exercises enable row level security;
alter table workout_logs enable row level security;
alter table set_logs enable row level security;
alter table progress_entries enable row level security;
alter table check_in_forms enable row level security;
alter table check_ins enable row level security;
alter table check_in_answers enable row level security;
alter table habits enable row level security;
alter table habit_logs enable row level security;
alter table appointments enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table saved_replies enable row level security;
alter table packages enable row level security;
alter table discount_codes enable row level security;
alter table subscriptions enable row level security;
alter table payments enable row level security;
alter table automations enable row level security;
alter table notifications enable row level security;
alter table leads enable row level security;
alter table audit_logs enable row level security;
alter table data_export_requests enable row level security;
alter table account_deletion_requests enable row level security;

-- =========================================================================
-- USERS
-- =========================================================================
create policy users_select_self_or_team on users for select
  using (
    id = auth_app_user_id()
    or id in (select user_id from clients where trainer_id in (select auth_team_trainer_ids()))
    or id in (select user_id from team_members where team_id = auth_team_id())
  );
create policy users_update_self on users for update using (id = auth_app_user_id());

-- =========================================================================
-- TEAMS / TEAM MEMBERS
-- =========================================================================
create policy teams_select_member on teams for select
  using (id in (select team_id from team_members where user_id = auth_app_user_id()) or owner_user_id = auth_app_user_id());
create policy teams_update_admin on teams for update
  using (owner_user_id = auth_app_user_id() or auth_role() = 'gym_admin');

create policy team_members_select on team_members for select
  using (team_id = auth_team_id() or user_id = auth_app_user_id());
create policy team_members_write_admin on team_members for insert
  with check (auth_role() = 'gym_admin');
create policy team_members_update_admin on team_members for update
  using (auth_role() = 'gym_admin');

-- =========================================================================
-- TRAINER PROFILES
-- =========================================================================
create policy trainer_profiles_select on trainer_profiles for select
  using (
    user_id = auth_app_user_id()
    or id in (select auth_team_trainer_ids())
    or id = (select trainer_id from clients where id = auth_client_id())
  );
create policy trainer_profiles_update_self on trainer_profiles for update using (user_id = auth_app_user_id());
create policy trainer_profiles_insert_self on trainer_profiles for insert with check (user_id = auth_app_user_id());

-- =========================================================================
-- CLIENTS  (the central scoping table for most coaching data)
-- =========================================================================
create policy clients_select on clients for select
  using (
    trainer_id = auth_trainer_profile_id()
    or trainer_id in (select auth_team_trainer_ids())
    or id = auth_client_id()
  );
create policy clients_write_trainer on clients for insert
  with check (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()));
create policy clients_update_trainer_or_self on clients for update
  using (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()) or id = auth_client_id());

create policy client_notes_trainer_only on client_notes for all
  using (client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())))
  with check (client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())));

create policy client_files_access on client_files for select
  using (client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())) or client_id = auth_client_id());
create policy client_files_write on client_files for insert
  with check (client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())) or client_id = auth_client_id());

-- =========================================================================
-- EXERCISES — global rows readable by all authenticated users; custom rows
-- scoped to their creator's team.
-- =========================================================================
create policy exercises_select on exercises for select
  using (created_by is null or team_id = auth_team_id() or created_by = auth_app_user_id());
create policy exercises_write on exercises for insert with check (created_by = auth_app_user_id());
create policy exercises_update on exercises for update using (created_by = auth_app_user_id());

-- =========================================================================
-- PROGRAMS / WORKOUTS / WORKOUT_EXERCISES
-- =========================================================================
create policy programs_select on programs for select
  using (
    trainer_id = auth_trainer_profile_id()
    or trainer_id in (select auth_team_trainer_ids())
    or client_id = auth_client_id()
  );
create policy programs_write_trainer on programs for all
  using (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()))
  with check (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()));

create policy workouts_select on workouts for select
  using (program_id in (select id from programs where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()) or client_id = auth_client_id()));
create policy workouts_write_trainer on workouts for all
  using (program_id in (select id from programs where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())))
  with check (program_id in (select id from programs where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())));

create policy workout_exercises_select on workout_exercises for select
  using (workout_id in (select id from workouts w join programs p on p.id = w.program_id
    where p.trainer_id = auth_trainer_profile_id() or p.trainer_id in (select auth_team_trainer_ids()) or p.client_id = auth_client_id()));
create policy workout_exercises_write_trainer on workout_exercises for all
  using (workout_id in (select id from workouts w join programs p on p.id = w.program_id
    where p.trainer_id = auth_trainer_profile_id() or p.trainer_id in (select auth_team_trainer_ids())))
  with check (workout_id in (select id from workouts w join programs p on p.id = w.program_id
    where p.trainer_id = auth_trainer_profile_id() or p.trainer_id in (select auth_team_trainer_ids())));

-- =========================================================================
-- LOGS / PROGRESS — client owns their own logs; trainer has read + comment
-- =========================================================================
create policy workout_logs_access on workout_logs for select
  using (client_id = auth_client_id() or client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())));
create policy workout_logs_write_client on workout_logs for insert with check (client_id = auth_client_id());
create policy workout_logs_update_client on workout_logs for update using (client_id = auth_client_id());

create policy set_logs_access on set_logs for select
  using (workout_log_id in (select id from workout_logs where client_id = auth_client_id()
    or client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()))));
create policy set_logs_write_client on set_logs for all
  using (workout_log_id in (select id from workout_logs where client_id = auth_client_id()))
  with check (workout_log_id in (select id from workout_logs where client_id = auth_client_id()));

create policy progress_entries_access on progress_entries for select
  using (client_id = auth_client_id() or client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())));
create policy progress_entries_write_client on progress_entries for insert with check (client_id = auth_client_id());

-- =========================================================================
-- CHECK-INS
-- =========================================================================
create policy check_in_forms_trainer on check_in_forms for all
  using (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()))
  with check (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()));

create policy check_ins_access on check_ins for select
  using (client_id = auth_client_id() or client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())));
create policy check_ins_write_client on check_ins for update using (client_id = auth_client_id());
create policy check_ins_write_trainer on check_ins for insert
  with check (client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())));

create policy check_in_answers_access on check_in_answers for select
  using (check_in_id in (select id from check_ins where client_id = auth_client_id()
    or client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()))));
create policy check_in_answers_write_client on check_in_answers for insert
  with check (check_in_id in (select id from check_ins where client_id = auth_client_id()));

-- =========================================================================
-- HABITS
-- =========================================================================
create policy habits_access on habits for select
  using (client_id = auth_client_id() or client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())));
create policy habits_write_trainer on habits for insert
  with check (client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids())));

create policy habit_logs_access on habit_logs for select
  using (habit_id in (select id from habits where client_id = auth_client_id()
    or client_id in (select id from clients where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()))));
create policy habit_logs_write_client on habit_logs for all
  using (habit_id in (select id from habits where client_id = auth_client_id()))
  with check (habit_id in (select id from habits where client_id = auth_client_id()));

-- =========================================================================
-- APPOINTMENTS
-- =========================================================================
create policy appointments_access on appointments for select
  using (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()) or client_id = auth_client_id());
create policy appointments_write on appointments for all
  using (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()) or client_id = auth_client_id())
  with check (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()) or client_id = auth_client_id());

-- =========================================================================
-- MESSAGING
-- =========================================================================
create policy conversations_access on conversations for select
  using (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()) or client_id = auth_client_id());
create policy conversations_write on conversations for insert
  with check (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()) or client_id = auth_client_id());

create policy messages_access on messages for select
  using (conversation_id in (select id from conversations where trainer_id = auth_trainer_profile_id()
    or trainer_id in (select auth_team_trainer_ids()) or client_id = auth_client_id()));
create policy messages_write on messages for insert
  with check (sender_id = auth_app_user_id() and conversation_id in (select id from conversations
    where trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()) or client_id = auth_client_id()));

create policy saved_replies_trainer on saved_replies for all
  using (trainer_id = auth_trainer_profile_id()) with check (trainer_id = auth_trainer_profile_id());

-- =========================================================================
-- PAYMENTS — financial data restricted; gym_admin visibility gated by
-- team_members.permissions->>'can_view_financials'
-- =========================================================================
create policy packages_access on packages for select
  using (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()));
create policy packages_write on packages for all
  using (trainer_id = auth_trainer_profile_id()) with check (trainer_id = auth_trainer_profile_id());

create policy discount_codes_trainer on discount_codes for all
  using (trainer_id = auth_trainer_profile_id()) with check (trainer_id = auth_trainer_profile_id());

create policy subscriptions_access on subscriptions for select
  using (client_id = auth_client_id() or client_id in (select id from clients where trainer_id = auth_trainer_profile_id()
    or trainer_id in (select auth_team_trainer_ids())));

create policy payments_access on payments for select
  using (
    client_id = auth_client_id()
    or client_id in (select id from clients where trainer_id = auth_trainer_profile_id())
    or client_id in (
      select c.id from clients c
      join team_members tm on tm.team_id = c.team_id and tm.user_id = auth_app_user_id()
      where coalesce((tm.permissions->>'can_view_financials')::boolean, tm.role = 'gym_admin')
    )
  );

-- =========================================================================
-- AUTOMATIONS / NOTIFICATIONS / LEADS
-- =========================================================================
create policy automations_trainer on automations for all
  using (trainer_id = auth_trainer_profile_id()) with check (trainer_id = auth_trainer_profile_id());

create policy notifications_self on notifications for select using (user_id = auth_app_user_id());
create policy notifications_update_self on notifications for update using (user_id = auth_app_user_id());

create policy leads_trainer on leads for all
  using (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()))
  with check (trainer_id = auth_trainer_profile_id() or trainer_id in (select auth_team_trainer_ids()));

-- =========================================================================
-- AUDIT / COMPLIANCE — read-only to owning user or admins, insert via
-- security-definer functions/service role only (never client-writable)
-- =========================================================================
create policy audit_logs_admin_read on audit_logs for select
  using (auth_role() = 'gym_admin' or actor_user_id = auth_app_user_id());

create policy data_export_self on data_export_requests for all
  using (user_id = auth_app_user_id()) with check (user_id = auth_app_user_id());

create policy account_deletion_self on account_deletion_requests for all
  using (user_id = auth_app_user_id()) with check (user_id = auth_app_user_id());
