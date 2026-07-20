// Domain types mirror db/migrations/0001_init.sql 1:1 so the demo data layer
// and (future) Supabase queries can share the same shapes.

export type UserRole = "trainer" | "client" | "assistant_coach" | "gym_admin";
export type ClientStatus = "trial" | "active" | "paused" | "at_risk" | "churned";
export type CoachingModality = "online" | "in_person" | "hybrid";
export type ExperienceLevel = "beginner" | "intermediate" | "advanced";
export type ProgramStatus = "draft" | "active" | "archived";
export type WorkoutLogStatus = "not_started" | "in_progress" | "completed" | "skipped";
export type AppointmentType = "consultation" | "one_on_one" | "check_in_call" | "group_session";
export type AppointmentStatus = "requested" | "confirmed" | "completed" | "cancelled" | "no_show";
export type MessageKind = "text" | "image" | "video" | "file" | "voice_note" | "announcement" | "system";
export type PackageKind = "subscription" | "one_time" | "session_pack" | "digital_product";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "paused";
export type PaymentStatus = "succeeded" | "failed" | "pending" | "refunded";
export type AutomationTrigger =
  | "client_added" | "program_assigned" | "workout_missed" | "workout_completed"
  | "check_in_submitted" | "check_in_overdue" | "appointment_booked"
  | "payment_failed" | "client_inactive" | "goal_achieved";
export type AutomationActionType =
  | "send_message" | "send_email" | "send_push" | "assign_form" | "assign_program"
  | "create_task" | "notify_trainer" | "change_client_status" | "add_tag";
export type LeadStage = "new_lead" | "contacted" | "consultation_booked" | "proposal_sent" | "won" | "lost";
export type EngagementCategory = "on_track" | "needs_attention" | "at_risk" | "improving" | "ready_for_progression";
export type CheckInFieldType =
  | "rating_scale" | "multiple_choice" | "yes_no" | "long_text" | "short_text" | "number"
  | "measurements" | "weight" | "progress_photo" | "sleep" | "energy" | "stress" | "hunger" | "soreness" | "satisfaction";

export interface AppUser {
  id: string;
  email: string;
  phone?: string;
  fullName: string;
  avatarUrl?: string;
  role: UserRole;
  timezone: string;
  mfaEnabled: boolean;
  onboardingCompletedAt?: string;
  lastActiveAt?: string;
  createdAt: string;
}

export interface Team {
  id: string;
  ownerUserId: string;
  name: string;
  slug: string;
  logoUrl?: string;
  brandPrimaryColor: string;
  brandAccentColor: string;
  locations: { id: string; name: string; address: string; timezone: string }[];
  seatLimit: number;
}

export interface TeamMember {
  id: string;
  teamId: string;
  userId: string;
  role: UserRole;
  permissions: { canViewFinancials?: boolean; canManageClients?: boolean; canManageTeam?: boolean };
  locationId?: string;
  acceptedAt?: string;
}

export interface TrainerProfile {
  id: string;
  userId: string;
  teamId?: string;
  headline?: string;
  bio?: string;
  specialties: string[];
  certifications: { name: string; issuer: string; year: number }[];
  yearsExperience?: number;
  businessName?: string;
  subscriptionPlan: "starter" | "growth" | "scale";
  stripeAccountId?: string;
  stripeChargesEnabled: boolean;
  availability: Record<string, { start: string; end: string }[]>;
  responseTimeMinutesAvg?: number;
}

export interface Client {
  id: string;
  userId: string;
  /** Undefined for a self-guided individual with no coach. */
  trainerId?: string;
  teamId?: string;
  status: ClientStatus;
  modality: CoachingModality;
  goals: string[];
  experienceLevel: ExperienceLevel;
  equipmentAccess: string[];
  injuriesLimitations?: string;
  tags: string[];
  engagementScore: number;
  engagementCategory: EngagementCategory;
  paymentStatus: "current" | "past_due" | "trialing" | "free";
  joinedAt: string;
  // denormalized for demo convenience
  name: string;
  email: string;
  avatarUrl?: string;
  phone?: string;
  program?: string;
}

export interface ClientNote {
  id: string;
  clientId: string;
  authorId: string;
  authorName: string;
  body: string;
  pinned: boolean;
  createdAt: string;
}

export interface ClientFile {
  id: string;
  clientId: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface Exercise {
  id: string;
  name: string;
  videoUrl?: string;
  thumbnailUrl: string;
  instructions: string;
  coachingCues: string[];
  commonMistakes: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipment: string[];
  difficulty: ExperienceLevel;
  movementPattern: string;
  trainingGoal: string[];
  isCustom: boolean;
}

export interface ProgressionRule {
  type: "increase_weight_on_target_reps" | "add_rep_weekly" | "deload_volume" | "swap_if_no_equipment";
  targetReps?: number;
  increment?: string;
  deloadPercent?: number;
  fallbackExerciseId?: string;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  section: "warmup" | "main" | "cooldown";
  groupKey?: string;
  groupType?: "single" | "superset" | "circuit";
  orderIndex: number;
  sets: number;
  reps?: string;
  weight?: string;
  durationSeconds?: number;
  distanceMeters?: number;
  tempo?: string;
  restSeconds: number;
  trainerNotes?: string;
  progressionRule?: ProgressionRule;
  substitutionExerciseIds: string[];
}

export interface Workout {
  id: string;
  programId: string;
  name: string;
  weekNumber: number;
  dayNumber: number;
  scheduledDate?: string;
  orderIndex: number;
  notes?: string;
  exercises: WorkoutExercise[];
}

export interface Program {
  id: string;
  /** Undefined for a program an individual built/picked for themselves. */
  trainerId?: string;
  clientId?: string;
  name: string;
  description?: string;
  isTemplate: boolean;
  status: ProgramStatus;
  durationWeeks: number;
  startDate?: string;
  goal?: string;
  createdByAI: boolean;
  workouts: Workout[];
}

export interface SetLog {
  id: string;
  workoutExerciseId: string;
  setNumber: number;
  repsCompleted?: number;
  weightUsed?: number;
  durationSeconds?: number;
  distanceMeters?: number;
  isPersonalRecord: boolean;
  completed: boolean;
}

export interface WorkoutLog {
  id: string;
  workoutId: string;
  clientId: string;
  status: WorkoutLogStatus;
  startedAt?: string;
  completedAt?: string;
  perceivedExertion?: number;
  clientNotes?: string;
  setLogs: SetLog[];
}

export interface ProgressEntry {
  id: string;
  clientId: string;
  entryDate: string;
  metric: string;
  value: number;
  unit: string;
  photoUrl?: string;
  note?: string;
}

export interface CheckInFormField {
  id: string;
  label: string;
  type: CheckInFieldType;
  options?: string[];
  required: boolean;
}

export interface CheckInForm {
  id: string;
  trainerId: string;
  name: string;
  isTemplate: boolean;
  recurrence: "daily" | "weekly" | "biweekly" | "monthly" | "one_off";
  fields: CheckInFormField[];
}

export interface CheckInAnswer {
  fieldId: string;
  fieldType: CheckInFieldType;
  label: string;
  valueText?: string;
  valueNumber?: number;
  valueJson?: unknown;
}

export interface CheckIn {
  id: string;
  formId: string;
  formName: string;
  clientId: string;
  dueDate: string;
  submittedAt?: string;
  reviewedAt?: string;
  trainerComment?: string;
  answers: CheckInAnswer[];
}

export interface Habit {
  id: string;
  clientId: string;
  name: string;
  targetValue?: number;
  targetUnit?: string;
  frequency: "daily" | "weekly";
  active: boolean;
  logs: { date: string; completed: boolean; value?: number }[];
}

export interface Appointment {
  id: string;
  trainerId: string;
  clientId?: string;
  clientName?: string;
  type: AppointmentType;
  status: AppointmentStatus;
  title: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  locationType: "online" | "in_person";
  meetingLink?: string;
  locationAddress?: string;
  recurrenceRule?: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  kind: MessageKind;
  body?: string;
  attachmentUrl?: string;
  attachmentDurationSeconds?: number;
  readAt?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  trainerId: string;
  clientId?: string;
  clientName?: string;
  clientAvatarUrl?: string;
  isAnnouncement: boolean;
  lastMessageAt: string;
  unreadCount: number;
  messages: Message[];
}

export interface Package {
  id: string;
  trainerId: string;
  name: string;
  kind: PackageKind;
  priceCents: number;
  currency: string;
  billingInterval?: "week" | "month";
  sessionCount?: number;
  trialDays: number;
  setupFeeCents: number;
  active: boolean;
}

export interface Subscription {
  id: string;
  clientId: string;
  packageId: string;
  packageName: string;
  status: SubscriptionStatus;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
}

export interface Payment {
  id: string;
  clientId: string;
  clientName: string;
  amountCents: number;
  currency: string;
  status: PaymentStatus;
  invoiceUrl?: string;
  failureReason?: string;
  paidAt?: string;
  createdAt: string;
}

export interface Automation {
  id: string;
  trainerId: string;
  name: string;
  active: boolean;
  trigger: AutomationTrigger;
  conditions: { field: string; operator: string; value: string }[];
  actions: { type: AutomationActionType; params: Record<string, string> }[];
  lastRunAt?: string;
  runCount: number;
}

export interface AppNotification {
  id: string;
  userId: string;
  category: "check_in" | "payment" | "workout" | "message" | "appointment" | "at_risk" | "pr" | "system";
  title: string;
  body?: string;
  link?: string;
  readAt?: string;
  createdAt: string;
}

export interface Lead {
  id: string;
  trainerId: string;
  fullName: string;
  email?: string;
  phone?: string;
  source: string;
  stage: LeadStage;
  goals?: string;
  notes?: string;
  followUpTask?: string;
  followUpDate?: string;
  consultationDate?: string;
  expectedValueCents?: number;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId?: string;
  createdAt: string;
}

export interface PriorityFeedItem {
  id: string;
  type: "missed_workout" | "check_in_submitted" | "personal_record" | "payment_failed" | "inactive" | "goal_achieved";
  severity: "info" | "warning" | "danger" | "success";
  clientId: string;
  clientName: string;
  clientAvatarUrl?: string;
  title: string;
  description: string;
  createdAt: string;
  actionLabel?: string;
  actionHref?: string;
}
