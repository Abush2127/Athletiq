import type { Habit } from "@/lib/types/domain";
import { dateDaysAgo, makeRng } from "@/lib/data/rng";

const rng = makeRng(11);

interface HabitDef {
  name: string;
  targetValue?: number;
  targetUnit?: string;
}

function buildHabit(clientId: string, def: HabitDef, days: number, adherence: number): Habit {
  const logs = [];
  for (let d = days - 1; d >= 0; d--) {
    logs.push({ date: dateDaysAgo(d), completed: rng.float() < adherence, value: def.targetValue ? Math.round(def.targetValue * (0.7 + rng.float() * 0.5)) : undefined });
  }
  return {
    id: `habit_${clientId}_${def.name.replace(/\s+/g, "_").toLowerCase()}`,
    clientId,
    name: def.name,
    targetValue: def.targetValue,
    targetUnit: def.targetUnit,
    frequency: "daily",
    active: true,
    logs,
  };
}

export function habitsForClient(clientId: string, adherence: number): Habit[] {
  const defs: HabitDef[] = [
    { name: "Daily Steps", targetValue: 8000, targetUnit: "steps" },
    { name: "Water Intake", targetValue: 100, targetUnit: "oz" },
    { name: "Protein Target", targetValue: 150, targetUnit: "g" },
    { name: "Sleep 7+ Hours", targetValue: 7, targetUnit: "hr" },
  ];
  return defs.map((d) => buildHabit(clientId, d, 21, adherence));
}
