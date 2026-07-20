-- Forma — core schema
-- Target: Supabase (Postgres 15+). Run in order against a fresh project.
-- Conventions: uuid primary keys, snake_case, timestamptz for all times,
-- soft-delete via deleted_at where records must be recoverable/auditable.

create extension if not exists "pgcrypto";

-- =========================================================================
-- ENUMS
-- =========================================================================
create type user_role as enum ('trainer', 'client', 'assistant_coach', 'gym_admin');
create type client_status as enum ('trial', 'active', 'paused', 'at_risk', 'churned');
create type coaching_modality as enum ('online', 'in_person', 'hybrid');
create type experience_level as enum ('beginner', 'intermediate', 'advanced');
create type program_status as enum ('draft', 'active', 'archived');
create type workout_log_status as enum ('not_started', 'in_progress', 'completed', 'skipped');
create type check_in_field_type as enum (
  'rating_scale', 'multiple_choice', 'yes_no', 'long_text', 'short_text',
  'number', 'measurements', 'weight', 'progress_photo',
  'sleep', 'energy', 'stress', 'hunger', 'soreness', 'satisfaction'
);
create type appointment_type as enum ('consultation', 'one_on_one', 'check_in_call', 'group_session');
create type appointment_status as enum ('requested', 'confirmed', 'completed', 'cancelled', 'no_show');
create type message_kind as enum ('text', 'image', 'video', 'file', 'voice_note', 'announcement', 'system');
create type package_kind as enum ('subscription', 'one_time', 'session_pack', 'digital_product');
create type subscription_status as enum ('trialing', 'active', 'past_due', 'canceled', 'paused');
create type payment_status as enum ('succeeded', 'failed', 'pending', 'refunded');
create type automation_trigger as enum (
  'client_added', 'program_assigned', 'workout_missed', 'workout_completed',
  'check_in_submitted', 'check_in_overdue', 'appointment_booked',
  'payment_failed', 'client_inactive', 'goal_achieved'
);
create type automation_action as enum (
  'send_message', 'send_email', 'send_push', 'assign_form', 'assign_program',
  'create_task', 'notify_trainer', 'change_client_status', 'add_tag'
);
create type lead_stage as enum ('new_lead', 'contacted', 'consultation_booked', 'proposal_sent', 'won', 'lost');
create type engagement_category as enum ('on_track', 'needs_attention', 'at_risk', 'improving', 'ready_for_progression');

-- =========================================================================
-- CORE IDENTITY
-- =========================================================================
create table users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique, -- references auth.users(id) in Supabase
  email text unique not null,
  phone text,
  full_name text not null,
  avatar_url text,
  role user_role not null,
  timezone text not null default 'America/New_York',
  mfa_enabled boolean not null default false,
  onboarding_completed_at timestamptz,
  consent_terms_accepted_at timestamptz,
  consent_marketing boolean not null default false,
  wearable_data_consent boolean not null default false,
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table teams ( -- a gym / studio / coaching business
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references users(id),
  name text not null,
  slug text unique not null,
  logo_url text,
  brand_primary_color text default '#111827',
  brand_accent_color text default '#B7F34A',
  locations jsonb not null default '[]', -- [{id,name,address,timezone}]
  seat_limit int not null default 5,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references teams(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role user_role not null, -- trainer | assistant_coach | gym_admin within this team
  permissions jsonb not null default '{}', -- {can_view_financials, can_manage_clients, can_manage_team, ...}
  location_id text,
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (team_id, user_id)
);

create table trainer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id) on delete cascade,
  team_id uuid references teams(id),
  headline text,
  bio text,
  specialties text[] not null default '{}',
  certifications jsonb not null default '[]', -- [{name, issuer, year, file_url}]
  years_experience int,
  business_name text,
  subscription_plan text not null default 'starter', -- starter | growth | scale
  stripe_account_id text,
  stripe_charges_enabled boolean not null default false,
  availability jsonb not null default '{}', -- {mon:[{start,end}], tue:[...], ...}
  response_time_minutes_avg int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =========================================================================
-- CLIENTS
-- =========================================================================
create table clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references users(id) on delete cascade,
  trainer_id uuid references trainer_profiles(id), -- null for a self-guided individual with no coach
  team_id uuid references teams(id),
  status client_status not null default 'trial',
  modality coaching_modality not null default 'online',
  goals text[] not null default '{}',
  experience_level experience_level not null default 'beginner',
  equipment_access text[] not null default '{}',
  injuries_limitations text,
  tags text[] not null default '{}',
  engagement_score int not null default 75 check (engagement_score between 0 and 100),
  engagement_category engagement_category not null default 'on_track',
  payment_status text not null default 'current', -- current | past_due | trialing | free
  joined_at timestamptz not null default now(),
  paused_at timestamptz,
  churned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table client_notes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  author_id uuid not null references users(id),
  body text not null,
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create table client_files (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  uploaded_by uuid not null references users(id),
  file_name text not null,
  storage_path text not null, -- Supabase Storage path (private bucket, signed URL access)
  file_type text not null,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- EXERCISES & PROGRAMMING
-- =========================================================================
create table exercises (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references users(id), -- null = system/global library
  team_id uuid references teams(id), -- null = global
  name text not null,
  video_url text,
  thumbnail_url text,
  instructions text,
  coaching_cues text[] not null default '{}',
  common_mistakes text[] not null default '{}',
  primary_muscles text[] not null default '{}',
  secondary_muscles text[] not null default '{}',
  equipment text[] not null default '{}',
  difficulty experience_level not null default 'beginner',
  movement_pattern text, -- squat, hinge, push, pull, carry, rotation, lunge, isolation
  training_goal text[] not null default '{}', -- strength, hypertrophy, endurance, mobility, power
  is_custom boolean not null default false,
  created_at timestamptz not null default now()
);

create table programs (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid references trainer_profiles(id), -- null for an individual's self-built/self-picked program
  client_id uuid references clients(id), -- null when it's a reusable template
  name text not null,
  description text,
  is_template boolean not null default false,
  status program_status not null default 'draft',
  duration_weeks int not null default 4,
  start_date date,
  goal text,
  created_by_ai boolean not null default false,
  ai_draft_approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table workouts (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references programs(id) on delete cascade,
  name text not null,
  week_number int not null default 1,
  day_number int not null default 1,
  scheduled_date date,
  order_index int not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create table workout_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references workouts(id) on delete cascade,
  exercise_id uuid not null references exercises(id),
  section text not null default 'main', -- warmup | main | cooldown
  group_key text, -- shared key groups supersets/circuits together
  group_type text, -- single | superset | circuit
  order_index int not null default 0,
  sets int not null default 3,
  reps text, -- '8-10' or '12'
  weight text, -- '135 lb' or '%1RM 70'
  duration_seconds int,
  distance_meters numeric,
  tempo text, -- e.g. '3-1-1-0'
  rest_seconds int not null default 90,
  trainer_notes text,
  progression_rule jsonb, -- {type:'increase_weight_on_target_reps', target_reps, increment}
  substitution_exercise_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

-- =========================================================================
-- LOGGING / PROGRESS
-- =========================================================================
create table workout_logs (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references workouts(id),
  client_id uuid not null references clients(id),
  status workout_log_status not null default 'not_started',
  started_at timestamptz,
  completed_at timestamptz,
  perceived_exertion int check (perceived_exertion between 1 and 10),
  client_notes text,
  created_at timestamptz not null default now()
);

create table set_logs (
  id uuid primary key default gen_random_uuid(),
  workout_log_id uuid not null references workout_logs(id) on delete cascade,
  workout_exercise_id uuid not null references workout_exercises(id),
  set_number int not null,
  reps_completed int,
  weight_used numeric,
  duration_seconds int,
  distance_meters numeric,
  is_personal_record boolean not null default false,
  completed boolean not null default false,
  completed_at timestamptz
);

create table progress_entries (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  entry_date date not null default current_date,
  metric text not null, -- body_weight | waist | chest | hips | arm | thigh | resting_hr | vo2 | mood | energy | sleep_hours | recovery
  value numeric not null,
  unit text not null default 'lb',
  photo_url text,
  note text,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- CHECK-INS
-- =========================================================================
create table check_in_forms (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references trainer_profiles(id),
  name text not null,
  is_template boolean not null default true,
  recurrence text not null default 'weekly', -- daily | weekly | biweekly | monthly | one_off
  fields jsonb not null default '[]', -- [{id,label,type,options,required}]
  created_at timestamptz not null default now()
);

create table check_ins (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references check_in_forms(id),
  client_id uuid not null references clients(id),
  due_date date not null,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references users(id),
  trainer_comment text,
  created_at timestamptz not null default now()
);

create table check_in_answers (
  id uuid primary key default gen_random_uuid(),
  check_in_id uuid not null references check_ins(id) on delete cascade,
  field_id text not null,
  field_type check_in_field_type not null,
  value_text text,
  value_number numeric,
  value_json jsonb
);

-- =========================================================================
-- HABITS
-- =========================================================================
create table habits (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  assigned_by uuid not null references users(id),
  name text not null, -- steps, water, sleep, protein, vegetables, meditation, mobility, morning_routine, meal_prep
  target_value numeric,
  target_unit text,
  frequency text not null default 'daily',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references habits(id) on delete cascade,
  log_date date not null default current_date,
  completed boolean not null default false,
  value numeric,
  unique (habit_id, log_date)
);

-- =========================================================================
-- SCHEDULING
-- =========================================================================
create table appointments (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references trainer_profiles(id),
  client_id uuid references clients(id),
  type appointment_type not null default 'one_on_one',
  status appointment_status not null default 'confirmed',
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null default 'America/New_York',
  location_type text not null default 'online', -- online | in_person
  meeting_link text,
  location_address text,
  recurrence_rule text, -- RRULE string, null if one-off
  reminder_sent_at timestamptz,
  cancelled_reason text,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- MESSAGING
-- =========================================================================
create table conversations (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references trainer_profiles(id),
  client_id uuid references clients(id), -- null for team-wide announcement threads
  is_announcement boolean not null default false,
  last_message_at timestamptz,
  created_at timestamptz not null default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  sender_id uuid not null references users(id),
  kind message_kind not null default 'text',
  body text,
  attachment_url text,
  attachment_duration_seconds int, -- for voice notes
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table saved_replies (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references trainer_profiles(id),
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- PAYMENTS
-- =========================================================================
create table packages (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references trainer_profiles(id),
  name text not null,
  kind package_kind not null,
  price_cents int not null,
  currency text not null default 'usd',
  billing_interval text, -- month | week | null for one_time
  session_count int, -- for session packs
  trial_days int not null default 0,
  setup_fee_cents int not null default 0,
  active boolean not null default true,
  stripe_price_id text,
  created_at timestamptz not null default now()
);

create table discount_codes (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references trainer_profiles(id),
  code text not null,
  percent_off int,
  amount_off_cents int,
  max_redemptions int,
  redeemed_count int not null default 0,
  expires_at timestamptz,
  unique (trainer_id, code)
);

create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id),
  package_id uuid not null references packages(id),
  status subscription_status not null default 'active',
  stripe_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now()
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id),
  subscription_id uuid references subscriptions(id),
  package_id uuid references packages(id),
  amount_cents int not null,
  currency text not null default 'usd',
  status payment_status not null,
  stripe_payment_intent_id text,
  invoice_url text,
  failure_reason text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- AUTOMATIONS & NOTIFICATIONS
-- =========================================================================
create table automations (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references trainer_profiles(id),
  name text not null,
  active boolean not null default true,
  trigger automation_trigger not null,
  conditions jsonb not null default '[]', -- [{field, operator, value}]
  actions jsonb not null default '[]', -- [{type: automation_action, params}]
  last_run_at timestamptz,
  run_count int not null default 0,
  created_at timestamptz not null default now()
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  category text not null, -- check_in | payment | workout | message | appointment | at_risk | pr | system
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- LEADS / CRM
-- =========================================================================
create table leads (
  id uuid primary key default gen_random_uuid(),
  trainer_id uuid not null references trainer_profiles(id),
  full_name text not null,
  email text,
  phone text,
  source text not null default 'referral', -- referral, instagram, website, walk_in, google, event
  stage lead_stage not null default 'new_lead',
  goals text,
  notes text,
  follow_up_task text,
  follow_up_date date,
  consultation_date timestamptz,
  expected_value_cents int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =========================================================================
-- AUDIT / SECURITY
-- =========================================================================
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references users(id),
  team_id uuid references teams(id),
  action text not null, -- e.g. 'client.status_changed', 'payment.refunded'
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}',
  ip_address inet,
  created_at timestamptz not null default now()
);

create table data_export_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  status text not null default 'pending', -- pending | ready | expired
  download_url text,
  requested_at timestamptz not null default now(),
  completed_at timestamptz
);

create table account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  reason text,
  status text not null default 'pending', -- pending | completed | cancelled
  requested_at timestamptz not null default now(),
  scheduled_for timestamptz,
  completed_at timestamptz
);

-- =========================================================================
-- INDEXES
-- =========================================================================
create index idx_clients_trainer on clients(trainer_id);
create index idx_clients_status on clients(status);
create index idx_clients_engagement on clients(engagement_category);
create index idx_programs_client on programs(client_id);
create index idx_workouts_program on workouts(program_id);
create index idx_workout_logs_client on workout_logs(client_id);
create index idx_set_logs_log on set_logs(workout_log_id);
create index idx_checkins_client on check_ins(client_id);
create index idx_habit_logs_habit_date on habit_logs(habit_id, log_date);
create index idx_appointments_trainer_time on appointments(trainer_id, starts_at);
create index idx_messages_conversation on messages(conversation_id, created_at);
create index idx_payments_client on payments(client_id);
create index idx_notifications_user_unread on notifications(user_id) where read_at is null;
create index idx_leads_trainer_stage on leads(trainer_id, stage);
create index idx_audit_logs_entity on audit_logs(entity_type, entity_id);

-- =========================================================================
-- updated_at trigger helper
-- =========================================================================
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_users_updated before update on users for each row execute function set_updated_at();
create trigger trg_teams_updated before update on teams for each row execute function set_updated_at();
create trigger trg_trainer_profiles_updated before update on trainer_profiles for each row execute function set_updated_at();
create trigger trg_clients_updated before update on clients for each row execute function set_updated_at();
create trigger trg_programs_updated before update on programs for each row execute function set_updated_at();
create trigger trg_leads_updated before update on leads for each row execute function set_updated_at();
