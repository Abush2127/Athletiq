# Forma

A training platform for one athlete or a whole client list. Individuals sign up and train themselves — pick a program, log every set, track progress, no coach required. Trainers, hybrid coaches, and gyms get the full business layer on top: client management, programming, check-ins, habits, messaging, scheduling, payments, automations, and an AI coaching assistant, plus a mobile-first client app for whoever they coach.

## Stack

- **Next.js 16** (App Router) + **TypeScript** + **Tailwind CSS v4**
- Hand-authored **shadcn/ui-style** primitives (Radix UI + CVA) in `components/ui`
- **TanStack Query**, **Zod**, **Recharts**, **dnd-kit** (drag-and-drop), **next-themes** (light/dark)
- Data layer designed for **Supabase** (Postgres + Auth + Storage + Realtime) and **Stripe Connect**

## Running locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Use the demo login screen (`/login`) to sign in as a trainer, the gym admin, a self-guided individual, or any coached client — no password required in demo mode. `/onboarding` starts with a chooser between the two paths ("Just for me" vs. "I coach clients or run a gym").

## How the demo works

This build ships with a fully-typed, deterministic, realistic dataset instead of a live database connection, so it runs standalone with zero setup:

- `db/migrations/0001_init.sql` — the complete Postgres schema (every table from the spec: users, trainer_profiles, clients, exercises, programs, workouts, workout_exercises, workout_logs, set_logs, check_ins, check_in_answers, habits, habit_logs, progress_entries, appointments, conversations, messages, packages, subscriptions, payments, automations, notifications, leads, teams, team_members, audit_logs, and supporting tables).
- `db/migrations/0002_rls_policies.sql` — role-based Row Level Security policies for trainer / client / assistant coach / gym admin.
- `lib/data/*` — a seeded, in-memory data layer (1 gym admin, 3 trainers, 12 coached clients, 2 self-guided individuals, real programs/workouts, weeks of workout history, check-ins, habits, messages, appointments, and payments including failed ones) exposed through `lib/data/repo.ts`. UI code only imports from `repo.ts`, so swapping in real Supabase queries later touches one file, not the app. A client's `trainerId` (and a program's) is optional — undefined means a self-guided individual with no coach; `repo.getIndividualClients()` / `repo.getClients()` split the two populations.
- `lib/session.tsx` — a local "who am I" context (swap for real Supabase Auth) with a role switcher in the demo login screen.

Because there's no external image/video hosting wired up in this environment, exercise media uses on-brand generated gradient thumbnails and a styled video placeholder rather than stock photography — swap in real Storage-backed URLs against the same `Exercise` type when connecting a real backend.

## Structure

- `app/dashboard/*` — trainer/admin experience (desktop & tablet optimized): dashboard, clients, programs & workout builder, exercise library, check-ins, habits, messages, schedule, payments, automations, AI assistant, leads/CRM, analytics, team (gym admin), settings.
- `app/app/*` — mobile-first client experience: today, workout player, programs, progress, messages, and a "more" menu (schedule, check-ins, habits, profile, billing, privacy).
- `app/onboarding` — guided trainer onboarding wizard.
- `lib/ai/assistant.ts` — the AI coaching assistant's draft generator. Every output includes its reasoning, the client data it used, a confidence/uncertainty notice, and requires explicit trainer approval before use — it never diagnoses injuries or medical conditions.

## Design system

Brand palette (charcoal / off-white / electric lime / blue / green / orange / red) is defined as CSS variables in `app/globals.css` and mapped into Tailwind's `@theme`, with full light/dark mode support via `next-themes`.
