import type { AppUser, Client, Team, TrainerProfile } from "@/lib/types/domain";
import { isoDaysAgo } from "@/lib/data/rng";

export const GYM_ADMIN_USER: AppUser = {
  id: "user_admin_grace",
  email: "grace@ironcollective.co",
  fullName: "Grace Whitmore",
  role: "gym_admin",
  timezone: "America/New_York",
  mfaEnabled: true,
  onboardingCompletedAt: isoDaysAgo(210),
  lastActiveAt: isoDaysAgo(0, 8, 10),
  createdAt: isoDaysAgo(400),
};

export const TEAM: Team = {
  id: "team_iron_collective",
  ownerUserId: GYM_ADMIN_USER.id,
  name: "Iron Collective Performance",
  slug: "iron-collective",
  brandPrimaryColor: "#111827",
  brandAccentColor: "#B7F34A",
  locations: [
    { id: "loc_downtown", name: "Downtown Studio", address: "412 Market St, Austin, TX", timezone: "America/Chicago" },
    { id: "loc_north", name: "North Loop Studio", address: "88 Rundberg Ln, Austin, TX", timezone: "America/Chicago" },
    { id: "loc_remote", name: "Remote / Online", address: "—", timezone: "America/Chicago" },
  ],
  seatLimit: 10,
};

interface TrainerSeed {
  user: AppUser;
  profile: TrainerProfile;
}

export const TRAINERS: TrainerSeed[] = [
  {
    user: {
      id: "user_trainer_jordan",
      email: "jordan@ironcollective.co",
      fullName: "Jordan Reyes",
      role: "trainer",
      timezone: "America/Chicago",
      mfaEnabled: true,
      onboardingCompletedAt: isoDaysAgo(180),
      lastActiveAt: isoDaysAgo(0, 7, 45),
      createdAt: isoDaysAgo(365),
      avatarUrl: undefined,
    },
    profile: {
      id: "trainer_jordan",
      userId: "user_trainer_jordan",
      teamId: TEAM.id,
      headline: "Strength & physique coach for busy professionals",
      bio: "12 years coaching lifters from their first squat to their first meet. I build programs around your schedule, not the other way around.",
      specialties: ["Strength Training", "Hypertrophy", "Powerlifting Prep", "Weight Management"],
      certifications: [
        { name: "CSCS", issuer: "NSCA", year: 2015 },
        { name: "Precision Nutrition L1", issuer: "Precision Nutrition", year: 2018 },
      ],
      yearsExperience: 12,
      businessName: "Reyes Performance Coaching",
      subscriptionPlan: "growth",
      stripeAccountId: "acct_demo_jordan",
      stripeChargesEnabled: true,
      availability: {
        mon: [{ start: "06:00", end: "12:00" }, { start: "16:00", end: "19:00" }],
        tue: [{ start: "06:00", end: "12:00" }],
        wed: [{ start: "06:00", end: "12:00" }, { start: "16:00", end: "19:00" }],
        thu: [{ start: "06:00", end: "12:00" }],
        fri: [{ start: "06:00", end: "14:00" }],
      },
      responseTimeMinutesAvg: 38,
    },
  },
  {
    user: {
      id: "user_trainer_maya",
      email: "maya@ironcollective.co",
      fullName: "Maya Chen",
      role: "trainer",
      timezone: "America/Chicago",
      mfaEnabled: false,
      onboardingCompletedAt: isoDaysAgo(140),
      lastActiveAt: isoDaysAgo(0, 9, 5),
      createdAt: isoDaysAgo(300),
    },
    profile: {
      id: "trainer_maya",
      userId: "user_trainer_maya",
      teamId: TEAM.id,
      headline: "Powerlifting coach & in-person strength specialist",
      bio: "Competitive powerlifter turned coach. I specialize in barbell strength, technique refinement, and meet prep for lifters of all levels.",
      specialties: ["Powerlifting", "Barbell Technique", "In-Person Coaching"],
      certifications: [{ name: "USAPL Coach", issuer: "USA Powerlifting", year: 2019 }],
      yearsExperience: 8,
      businessName: "Chen Strength Lab",
      subscriptionPlan: "starter",
      stripeAccountId: "acct_demo_maya",
      stripeChargesEnabled: true,
      availability: {
        mon: [{ start: "07:00", end: "15:00" }],
        wed: [{ start: "07:00", end: "15:00" }],
        fri: [{ start: "07:00", end: "15:00" }],
        sat: [{ start: "08:00", end: "12:00" }],
      },
      responseTimeMinutesAvg: 92,
    },
  },
  {
    user: {
      id: "user_trainer_devon",
      email: "devon@ironcollective.co",
      fullName: "Devon Marshall",
      role: "trainer",
      timezone: "America/Chicago",
      mfaEnabled: false,
      onboardingCompletedAt: undefined,
      lastActiveAt: isoDaysAgo(1, 18, 20),
      createdAt: isoDaysAgo(60),
    },
    profile: {
      id: "trainer_devon",
      userId: "user_trainer_devon",
      teamId: TEAM.id,
      headline: "Sustainable weight loss & habit-based coaching",
      bio: "I help people build fitness habits that actually stick — no crash diets, no burnout programs.",
      specialties: ["Weight Loss", "Habit Coaching", "Nutrition Basics"],
      certifications: [{ name: "NASM-CPT", issuer: "NASM", year: 2022 }],
      yearsExperience: 3,
      businessName: "Marshall Fitness Co",
      subscriptionPlan: "scale",
      stripeAccountId: undefined,
      stripeChargesEnabled: false,
      availability: {
        tue: [{ start: "17:00", end: "20:00" }],
        thu: [{ start: "17:00", end: "20:00" }],
      },
      responseTimeMinutesAvg: 210,
    },
  },
];

export const PRIMARY_TRAINER = TRAINERS[0]!;

interface ClientSeed {
  user: AppUser;
  client: Omit<Client, "engagementScore" | "engagementCategory">;
}

// name, email, trainerId, status, modality, goals, experience, equipment, injuries, tags, paymentStatus, program, daysSinceJoin
export const CLIENT_SEEDS: ClientSeed[] = [
  {
    user: { id: "user_client_sarah", email: "sarah.whitfield@gmail.com", fullName: "Sarah Whitfield", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(0, 6, 40), createdAt: isoDaysAgo(150) },
    client: { id: "client_sarah", userId: "user_client_sarah", trainerId: "trainer_jordan", teamId: TEAM.id, status: "active", modality: "online", goals: ["Lose 15 lb", "Build sustainable habits"], experienceLevel: "intermediate", equipmentAccess: ["Full Gym"], tags: ["nutrition-focus"], paymentStatus: "current", joinedAt: isoDaysAgo(150), name: "Sarah Whitfield", email: "sarah.whitfield@gmail.com", program: "Fat Loss Foundations" },
  },
  {
    user: { id: "user_client_marcus", email: "marcus.johnson88@gmail.com", fullName: "Marcus Johnson", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(0, 5, 55), createdAt: isoDaysAgo(220) },
    client: { id: "client_marcus", userId: "user_client_marcus", trainerId: "trainer_jordan", teamId: TEAM.id, status: "active", modality: "hybrid", goals: ["Add 20 lb to squat", "Build muscle"], experienceLevel: "advanced", equipmentAccess: ["Full Gym"], tags: ["strength-focus", "vip"], paymentStatus: "current", joinedAt: isoDaysAgo(220), name: "Marcus Johnson", email: "marcus.johnson88@gmail.com", program: "Hypertrophy Block — Upper/Lower" },
  },
  {
    user: { id: "user_client_priya", email: "priya.patel@outlook.com", fullName: "Priya Patel", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(6, 20, 0), createdAt: isoDaysAgo(95) },
    client: { id: "client_priya", userId: "user_client_priya", trainerId: "trainer_jordan", teamId: TEAM.id, status: "at_risk", modality: "online", goals: ["General fitness", "More energy"], experienceLevel: "beginner", equipmentAccess: ["Dumbbells", "Resistance Bands"], injuriesLimitations: "Mild lower back sensitivity — avoids loaded spinal flexion.", tags: ["at-risk"], paymentStatus: "current", joinedAt: isoDaysAgo(95), name: "Priya Patel", email: "priya.patel@outlook.com", program: "Foundations — Full Body" },
  },
  {
    user: { id: "user_client_tom", email: "tom.baxter@yahoo.com", fullName: "Tom Baxter", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(0, 12, 0), createdAt: isoDaysAgo(9) },
    client: { id: "client_tom", userId: "user_client_tom", trainerId: "trainer_jordan", teamId: TEAM.id, status: "trial", modality: "online", goals: ["Get back in shape after a long break"], experienceLevel: "beginner", equipmentAccess: ["Home Gym (basic)"], tags: ["new"], paymentStatus: "trialing", joinedAt: isoDaysAgo(9), name: "Tom Baxter", email: "tom.baxter@yahoo.com", program: "Foundations — Full Body" },
  },
  {
    user: { id: "user_client_elena", email: "elena.vasquez@gmail.com", fullName: "Elena Vasquez", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(0, 15, 10), createdAt: isoDaysAgo(180) },
    client: { id: "client_elena", userId: "user_client_elena", trainerId: "trainer_jordan", teamId: TEAM.id, status: "active", modality: "in_person", goals: ["Sub-4-hour marathon"], experienceLevel: "intermediate", equipmentAccess: ["Full Gym", "Treadmill"], tags: ["endurance"], paymentStatus: "current", joinedAt: isoDaysAgo(180), name: "Elena Vasquez", email: "elena.vasquez@gmail.com", program: "Marathon Base Building" },
  },
  {
    user: { id: "user_client_james", email: "james.oconnor@gmail.com", fullName: "James O'Connor", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(11, 9, 0), createdAt: isoDaysAgo(260) },
    client: { id: "client_james", userId: "user_client_james", trainerId: "trainer_maya", teamId: TEAM.id, status: "paused", modality: "in_person", goals: ["Return to squatting pain-free"], experienceLevel: "intermediate", equipmentAccess: ["Full Gym"], injuriesLimitations: "Recovering from a minor meniscus strain (cleared for light loading by PT as of 3 weeks ago).", tags: ["injury-recovery"], paymentStatus: "current", joinedAt: isoDaysAgo(260), name: "James O'Connor", email: "james.oconnor@gmail.com", program: "Return-to-Squat Rehab" },
  },
  {
    user: { id: "user_client_nina", email: "nina.kowalski@gmail.com", fullName: "Nina Kowalski", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(0, 4, 30), createdAt: isoDaysAgo(310) },
    client: { id: "client_nina", userId: "user_client_nina", trainerId: "trainer_maya", teamId: TEAM.id, status: "active", modality: "hybrid", goals: ["Total 900 lb at April meet"], experienceLevel: "advanced", equipmentAccess: ["Full Gym", "Competition Plates"], tags: ["competitor", "vip"], paymentStatus: "current", joinedAt: isoDaysAgo(310), name: "Nina Kowalski", email: "nina.kowalski@gmail.com", program: "Meet Prep — 12 Week Peak" },
  },
  {
    user: { id: "user_client_david", email: "david.kim.fit@gmail.com", fullName: "David Kim", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(2, 21, 0), createdAt: isoDaysAgo(130) },
    client: { id: "client_david", userId: "user_client_david", trainerId: "trainer_maya", teamId: TEAM.id, status: "active", modality: "online", goals: ["Build consistent training habit"], experienceLevel: "beginner", equipmentAccess: ["Dumbbells"], tags: ["payment-issue"], paymentStatus: "past_due", joinedAt: isoDaysAgo(130), name: "David Kim", email: "david.kim.fit@gmail.com", program: "Foundations — Full Body" },
  },
  {
    user: { id: "user_client_rachel", email: "rachel.adams@gmail.com", fullName: "Rachel Adams", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(0, 10, 0), createdAt: isoDaysAgo(75) },
    client: { id: "client_rachel", userId: "user_client_rachel", trainerId: "trainer_maya", teamId: TEAM.id, status: "active", modality: "in_person", goals: ["Rebuild core & pelvic floor strength postpartum"], experienceLevel: "beginner", equipmentAccess: ["Full Gym"], injuriesLimitations: "6 months postpartum, cleared for exercise by OB. Progressing core loading gradually.", tags: ["postpartum"], paymentStatus: "current", joinedAt: isoDaysAgo(75), name: "Rachel Adams", email: "rachel.adams@gmail.com", program: "Postpartum Return-to-Strength" },
  },
  {
    user: { id: "user_client_chris", email: "chris.bennett@gmail.com", fullName: "Chris Bennett", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(9, 8, 0), createdAt: isoDaysAgo(200) },
    client: { id: "client_chris", userId: "user_client_chris", trainerId: "trainer_devon", teamId: TEAM.id, status: "at_risk", modality: "online", goals: ["Lose 30 lb"], experienceLevel: "beginner", equipmentAccess: ["Home Gym (basic)"], tags: ["at-risk", "inactive"], paymentStatus: "current", joinedAt: isoDaysAgo(200), name: "Chris Bennett", email: "chris.bennett@gmail.com", program: "Fat Loss Foundations" },
  },
  {
    user: { id: "user_client_amara", email: "amara.okafor@gmail.com", fullName: "Amara Okafor", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(0, 3, 20), createdAt: isoDaysAgo(240) },
    client: { id: "client_amara", userId: "user_client_amara", trainerId: "trainer_devon", teamId: TEAM.id, status: "active", modality: "hybrid", goals: ["Prep for first bodybuilding show"], experienceLevel: "advanced", equipmentAccess: ["Full Gym"], tags: ["competitor"], paymentStatus: "current", joinedAt: isoDaysAgo(240), name: "Amara Okafor", email: "amara.okafor@gmail.com", program: "Contest Prep — Phase 2" },
  },
  {
    user: { id: "user_client_liam", email: "liam.sullivan@gmail.com", fullName: "Liam Sullivan", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(0, 22, 0), createdAt: isoDaysAgo(2) },
    client: { id: "client_liam", userId: "user_client_liam", trainerId: "trainer_devon", teamId: TEAM.id, status: "trial", modality: "online", goals: ["Just starting out — build the habit"], experienceLevel: "beginner", equipmentAccess: ["None yet"], tags: ["new"], paymentStatus: "trialing", joinedAt: isoDaysAgo(2), name: "Liam Sullivan", email: "liam.sullivan@gmail.com", program: "Foundations — Full Body" },
  },
  // Self-guided individuals — no trainer_id / team_id. Same client shape
  // and mobile experience as a coached client, just self-directed: they
  // pick their own program from the public template library instead of
  // having one assigned, and there's no coach to message or review them.
  {
    user: { id: "user_client_alex", email: "alex.rivera@gmail.com", fullName: "Alex Rivera", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(0, 9, 0), createdAt: isoDaysAgo(34) },
    client: { id: "client_alex", userId: "user_client_alex", status: "active", modality: "online", goals: ["Build a consistent home workout habit"], experienceLevel: "beginner", equipmentAccess: ["Home Gym (basic)"], tags: ["individual"], paymentStatus: "free", joinedAt: isoDaysAgo(34), name: "Alex Rivera", email: "alex.rivera@gmail.com", program: "Foundations — Full Body" },
  },
  {
    user: { id: "user_client_jamie", email: "jamie.chen.fit@gmail.com", fullName: "Jamie Chen", role: "client", timezone: "America/Chicago", mfaEnabled: false, lastActiveAt: isoDaysAgo(0, 20, 0), createdAt: isoDaysAgo(88) },
    client: { id: "client_jamie", userId: "user_client_jamie", status: "active", modality: "online", goals: ["Build muscle training on my own schedule"], experienceLevel: "intermediate", equipmentAccess: ["Full Gym"], tags: ["individual"], paymentStatus: "free", joinedAt: isoDaysAgo(88), name: "Jamie Chen", email: "jamie.chen.fit@gmail.com", program: "Upper/Lower Hypertrophy" },
  },
];

export const INDIVIDUAL_CLIENT_IDS = ["client_alex", "client_jamie"];

export function trainerForClient(clientId: string) {
  const seed = CLIENT_SEEDS.find((c) => c.client.id === clientId);
  return TRAINERS.find((t) => t.profile.id === seed?.client.trainerId);
}
