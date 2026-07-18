import type { CheckIn, CheckInForm } from "@/lib/types/domain";
import { dateDaysAgo, isoDaysAgo, makeRng } from "@/lib/data/rng";

const rng = makeRng(7);

export const WEEKLY_CHECKIN_FORM: CheckInForm = {
  id: "form_weekly_standard",
  trainerId: "trainer_jordan",
  name: "Weekly Check-In",
  isTemplate: true,
  recurrence: "weekly",
  fields: [
    { id: "f_weight", label: "Current body weight", type: "weight", required: true },
    { id: "f_sleep", label: "Average hours of sleep per night", type: "sleep", required: true },
    { id: "f_energy", label: "Energy levels this week", type: "energy", required: true },
    { id: "f_stress", label: "Stress levels this week", type: "stress", required: true },
    { id: "f_soreness", label: "Muscle soreness / recovery", type: "soreness", required: true },
    { id: "f_hunger", label: "Hunger / appetite this week", type: "hunger", required: false },
    { id: "f_satisfaction", label: "How satisfied are you with your training this week?", type: "satisfaction", required: true },
    { id: "f_adherence", label: "Did you hit your nutrition targets this week?", type: "multiple_choice", options: ["Every day", "Most days", "About half the time", "Rarely"], required: true },
    { id: "f_wins", label: "What went well this week?", type: "long_text", required: false },
    { id: "f_flags", label: "Anything to flag for your coach?", type: "long_text", required: false },
    { id: "f_photo", label: "Progress photo (optional)", type: "progress_photo", required: false },
  ],
};

export const NUTRITION_ONLY_FORM: CheckInForm = {
  id: "form_nutrition_biweekly",
  trainerId: "trainer_devon",
  name: "Habit & Nutrition Pulse",
  isTemplate: true,
  recurrence: "biweekly",
  fields: [
    { id: "f_water", label: "Did you hit your water target most days?", type: "yes_no", required: true },
    { id: "f_meals", label: "How many meals did you plan ahead this week?", type: "number", required: true },
    { id: "f_energy2", label: "Energy levels", type: "energy", required: true },
    { id: "f_notes", label: "Anything on your mind?", type: "long_text", required: false },
  ],
};

const SATISFACTION_NOTES = [
  "Felt strong all week, really enjoyed the upper body session.",
  "A bit tired going into the week but pushed through — proud of showing up.",
  "Best week in a while, hit every session on time.",
  "Struggled with motivation mid-week but finished strong.",
  "Loved the new exercises you added, felt fresh.",
];
const FLAG_NOTES = [
  "",
  "",
  "Right shoulder felt a little tight during pressing — nothing major.",
  "Travel next week, may need to shift session days.",
  "",
  "Sleep has been rough with the new baby, running on fumes.",
];

export function buildWeeklyCheckIns(clientId: string, weeksBack: number, opts: { startWeight: number; weightTrendPerWeek: number; missRecent?: boolean; overdueCurrent?: boolean }): CheckIn[] {
  const out: CheckIn[] = [];
  for (let w = weeksBack; w >= 0; w--) {
    const dueDate = dateDaysAgo(w * 7);
    const isCurrent = w === 0;
    const skip = isCurrent && opts.overdueCurrent;
    const submitted = !skip && (isCurrent ? rng.bool(0.6) : true) && !(opts.missRecent && w === 1);
    const weight = Math.round((opts.startWeight - opts.weightTrendPerWeek * (weeksBack - w)) * 10) / 10;
    out.push({
      id: `ci_${clientId}_${w}`,
      formId: WEEKLY_CHECKIN_FORM.id,
      formName: WEEKLY_CHECKIN_FORM.name,
      clientId,
      dueDate,
      submittedAt: submitted ? isoDaysAgo(w * 7, rng.int(7, 21), rng.int(0, 59)) : undefined,
      reviewedAt: submitted && w > 0 ? isoDaysAgo(w * 7 - 1, rng.int(8, 20)) : undefined,
      trainerComment: submitted && w > 0 && w % 2 === 0 ? "Nice work — let's keep this momentum going into next week." : undefined,
      answers: submitted
        ? [
            { fieldId: "f_weight", fieldType: "weight", label: "Current body weight", valueNumber: weight },
            { fieldId: "f_sleep", fieldType: "sleep", label: "Average hours of sleep per night", valueNumber: rng.int(5, 8) },
            { fieldId: "f_energy", fieldType: "energy", label: "Energy levels this week", valueNumber: rng.int(5, 9) },
            { fieldId: "f_stress", fieldType: "stress", label: "Stress levels this week", valueNumber: rng.int(2, 7) },
            { fieldId: "f_soreness", fieldType: "soreness", label: "Muscle soreness / recovery", valueNumber: rng.int(2, 6) },
            { fieldId: "f_hunger", fieldType: "hunger", label: "Hunger / appetite this week", valueNumber: rng.int(3, 8) },
            { fieldId: "f_satisfaction", fieldType: "satisfaction", label: "How satisfied are you with your training this week?", valueNumber: rng.int(6, 10) },
            { fieldId: "f_adherence", fieldType: "multiple_choice", label: "Nutrition adherence", valueText: rng.pick(["Every day", "Most days", "About half the time"]) },
            { fieldId: "f_wins", fieldType: "long_text", label: "What went well this week?", valueText: rng.pick(SATISFACTION_NOTES) },
            { fieldId: "f_flags", fieldType: "long_text", label: "Anything to flag for your coach?", valueText: rng.pick(FLAG_NOTES) },
          ]
        : [],
    });
  }
  return out;
}
