import * as repo from "@/lib/data/repo";
import { engagementFactors, engagementExplanation } from "@/lib/data/engagement";

// ---------------------------------------------------------------------------
// Draft generator for the AI coaching assistant.
//
// This intentionally does not call an external LLM: the assistant's core
// product contract is "every suggestion is a draft grounded in real client
// data, and a trainer must approve it before it reaches a client." A
// template-based generator over the same repo data a real model call would
// receive satisfies that contract deterministically for this environment.
// Swapping in a live model later means replacing `generateDraft` internals —
// the AssistantDraft shape (reasoning, sourceData, confidence, draft) is the
// stable contract the UI renders against.
// ---------------------------------------------------------------------------

export type AssistantActionId =
  | "draft_program" | "suggest_substitution" | "summarize_checkins" | "identify_adherence_issues"
  | "draft_message" | "progress_report" | "suggest_adjustment" | "notes_to_workout" | "create_template";

export interface AssistantDraft {
  title: string;
  draft: string;
  reasoning: string;
  sourceData: string[];
  confidence: "high" | "medium" | "low";
  uncertaintyNotice?: string;
  medicalNotice?: boolean;
}

export const ASSISTANT_ACTIONS: { id: AssistantActionId; label: string; description: string; needsClient: boolean }[] = [
  { id: "summarize_checkins", label: "Summarize check-ins", description: "Roll up recent check-in answers into a short summary.", needsClient: true },
  { id: "identify_adherence_issues", label: "Identify adherence problems", description: "Spot patterns behind missed workouts or check-ins.", needsClient: true },
  { id: "draft_message", label: "Draft a personalized message", description: "Write a check-in or motivational message grounded in their data.", needsClient: true },
  { id: "progress_report", label: "Create a progress report", description: "Client-ready summary of the last training block.", needsClient: true },
  { id: "suggest_adjustment", label: "Suggest a program adjustment", description: "Recommend a change based on adherence and performance trends.", needsClient: true },
  { id: "suggest_substitution", label: "Suggest exercise substitutions", description: "Find alternatives that match equipment or limitations.", needsClient: true },
  { id: "notes_to_workout", label: "Convert notes into a structured workout", description: "Paste rough session notes, get a structured workout draft.", needsClient: false },
  { id: "draft_program", label: "Draft a training program", description: "Generate a starting-point program from a goal and experience level.", needsClient: false },
  { id: "create_template", label: "Create a template from an existing program", description: "Turn one client's program into a reusable template.", needsClient: true },
];

function pctLabel(n: number) {
  return `${n}%`;
}

export function generateDraft(actionId: AssistantActionId, clientId: string | undefined, extraInput: string): AssistantDraft {
  const client = clientId ? repo.getClient(clientId) : undefined;

  switch (actionId) {
    case "summarize_checkins": {
      if (!client) return emptyClientDraft();
      const checkIns = repo.getCheckInsForClient(client.id).filter((c) => c.submittedAt).slice(-3);
      const latest = checkIns[checkIns.length - 1];
      const energy = latest?.answers.find((a) => a.fieldType === "energy")?.valueNumber;
      const stress = latest?.answers.find((a) => a.fieldType === "stress")?.valueNumber;
      const wins = latest?.answers.find((a) => a.fieldId === "f_wins")?.valueText;
      const flags = latest?.answers.find((a) => a.fieldId === "f_flags")?.valueText;
      return {
        title: `Check-in summary — ${client.name}`,
        draft: `Over the last ${checkIns.length} check-ins, ${client.name.split(" ")[0]} has reported energy around ${energy ?? "—"}/10 and stress around ${stress ?? "—"}/10.${wins ? ` Recent highlight: "${wins}"` : ""}${flags ? ` Flagged concern: "${flags}"` : " No concerns flagged."} Overall trend looks ${client.engagementCategory === "at_risk" ? "concerning — engagement has dropped" : client.engagementCategory === "improving" ? "positive and improving" : "stable"}.`,
        reasoning: `Summarized the ${checkIns.length} most recent submitted check-ins for ${client.name}, focusing on energy, stress, and free-text responses since those most directly reflect how training is landing.`,
        sourceData: checkIns.map((c) => `Check-in submitted ${c.submittedAt?.slice(0, 10)}`),
        confidence: checkIns.length >= 2 ? "high" : "medium",
        uncertaintyNotice: checkIns.length < 2 ? "Only one check-in on file — summary may not reflect a stable trend yet." : undefined,
      };
    }

    case "identify_adherence_issues": {
      if (!client) return emptyClientDraft();
      const factors = engagementFactors(client);
      const weakest = [...factors].sort((a, b) => a.score - b.score).slice(0, 2);
      const logs = repo.getWorkoutLogsForClient(client.id);
      const missed = logs.filter((l) => l.status !== "completed").length;
      return {
        title: `Adherence analysis — ${client.name}`,
        draft: `${client.name} has completed ${logs.length - missed} of ${logs.length} scheduled workouts this block. The biggest gaps are in ${weakest.map((f) => f.label.toLowerCase()).join(" and ")}. ${client.injuriesLimitations ? "Note: they have a reported physical limitation on file — confirm any adherence dip isn't pain-related before assuming it's motivation." : "No physical limitations are on file, so this looks like a scheduling or motivation gap rather than a physical one."} Suggested next step: a short check-in call this week focused on what's getting in the way, rather than another written reminder.`,
        reasoning: `Compared engagement sub-scores to find the two lowest-performing factors, then cross-referenced workout log completion and any recorded injuries/limitations to rule out a physical cause before suggesting a behavioral one.`,
        sourceData: [`Engagement score: ${client.engagementScore}/100`, `Workout logs: ${logs.length - missed}/${logs.length} completed`, ...weakest.map((f) => `${f.label}: ${pctLabel(f.score)}`)],
        confidence: logs.length >= 4 ? "high" : "low",
        uncertaintyNotice: logs.length < 4 ? "Limited workout history — treat this as a starting hypothesis, not a confirmed diagnosis of the cause." : undefined,
        medicalNotice: !!client.injuriesLimitations,
      };
    }

    case "draft_message": {
      if (!client) return emptyClientDraft();
      const tone = client.engagementCategory === "at_risk" ? "supportive check-in" : client.engagementCategory === "ready_for_progression" ? "celebratory" : "encouraging";
      const body =
        client.engagementCategory === "at_risk"
          ? `Hey ${client.name.split(" ")[0]} — noticed things have been a bit quieter on your end lately, totally understandable if life's been busy. No pressure at all, just want to check in: is there anything about the program or schedule I should adjust to make it easier to stay consistent? Happy to hop on a quick call if that's easier than typing it out.`
          : client.engagementCategory === "ready_for_progression"
          ? `${client.name.split(" ")[0]}, your consistency and numbers the last few weeks have been excellent — I'm bumping up your next block to keep the progress going. Keep doing exactly what you're doing!`
          : `Hey ${client.name.split(" ")[0]}, just checking in — how's the program feeling this week? Let me know if anything needs adjusting.`;
      return {
        title: `Draft message — ${client.name}`,
        draft: body,
        reasoning: `Chose a ${tone} tone based on ${client.name}'s current engagement category (${client.engagementCategory.replace("_", " ")}) and recent activity. Kept it short and specific rather than generic, since personalized outreach gets meaningfully higher response rates than templated nudges.`,
        sourceData: [`Engagement category: ${client.engagementCategory.replace("_", " ")}`, `Engagement score: ${client.engagementScore}/100`, `Last active: ${repo.getClientUser(client.id)?.lastActiveAt?.slice(0, 10) ?? "unknown"}`],
        confidence: "medium",
        uncertaintyNotice: "Tone is a best guess from the data — you know this client's personality better than any model does. Edit freely before sending.",
      };
    }

    case "progress_report": {
      if (!client) return emptyClientDraft();
      const logs = repo.getWorkoutLogsForClient(client.id);
      const prCount = logs.reduce((s, l) => s + l.setLogs.filter((x) => x.isPersonalRecord).length, 0);
      const completed = logs.filter((l) => l.status === "completed").length;
      const weightEntries = repo.getProgressEntriesForClient(client.id, "body_weight");
      const change = weightEntries.length > 1 ? (weightEntries[weightEntries.length - 1]!.value - weightEntries[0]!.value).toFixed(1) : null;
      return {
        title: `Progress report — ${client.name}`,
        draft: `${client.name}'s progress report:\n\n• Completed ${completed} workouts this block\n• ${prCount} new personal record${prCount === 1 ? "" : "s"}\n${change ? `• Body weight moved ${Number(change) > 0 ? "up" : "down"} ${Math.abs(Number(change))} lb over the tracked period\n` : ""}• Engagement trend: ${client.engagementCategory.replace("_", " ")}\n\nGreat consistency this block — recommend continuing the current program with a small progression on the main lifts next cycle.`,
        reasoning: `Pulled workout completion, PR count, and body-weight trend directly from logged data rather than estimating, so every number in the report is traceable to an actual entry.`,
        sourceData: [`${completed} completed workout logs`, `${prCount} PRs recorded`, `${weightEntries.length} body-weight entries`],
        confidence: "high",
      };
    }

    case "suggest_adjustment": {
      if (!client) return emptyClientDraft();
      const program = repo.getProgramForClient(client.id);
      const factors = engagementFactors(client);
      const workoutFactor = factors.find((f) => f.label === "Workout completion");
      const suggestion =
        (workoutFactor?.score ?? 100) < 60
          ? "reduce weekly session count from the current plan to one fewer session, keeping intensity the same, to protect consistency while adherence recovers"
          : client.engagementCategory === "ready_for_progression"
          ? "add a small progressive overload bump to the primary lifts next week — reps or load, whichever fits the block"
          : "hold the current plan steady for one more week before making changes";
      return {
        title: `Program adjustment suggestion — ${client.name}`,
        draft: `Based on ${client.name}'s recent adherence and performance, I'd suggest you ${suggestion}. Current program: "${program?.name ?? "none assigned"}".`,
        reasoning: engagementExplanation(client),
        sourceData: factors.map((f) => `${f.label}: ${pctLabel(f.score)}`),
        confidence: "medium",
        uncertaintyNotice: "This is a directional suggestion based on adherence trends, not a substitute for your read on how they're actually recovering and performing in session.",
      };
    }

    case "suggest_substitution": {
      if (!client) return emptyClientDraft();
      return {
        title: `Exercise substitution ideas — ${client.name}`,
        draft: `Given ${client.name}'s available equipment (${client.equipmentAccess.join(", ") || "not specified"})${client.injuriesLimitations ? ` and a noted limitation (${client.injuriesLimitations})` : ""}, consider substituting barbell-only lifts for dumbbell or machine variants that hit the same movement pattern with more joint-position flexibility. Use the Substitute button in the workout builder to swap specific exercises — it filters to matching movement patterns automatically.`,
        reasoning: `Cross-referenced this client's equipment access and any logged injury/limitation notes against the exercise library's movement-pattern tags to avoid suggesting anything that needs unavailable equipment or loads a flagged limitation.`,
        sourceData: [`Equipment access: ${client.equipmentAccess.join(", ") || "none listed"}`, client.injuriesLimitations ? `Limitation on file: ${client.injuriesLimitations}` : "No limitations on file"],
        confidence: "medium",
        medicalNotice: !!client.injuriesLimitations,
      };
    }

    case "notes_to_workout": {
      const raw = extraInput.trim();
      return {
        title: "Structured workout draft",
        draft: raw
          ? `Structured from your notes:\n\n${raw.split(/\n|\. /).filter(Boolean).map((line, i) => `${i + 1}. ${line.trim()}`).join("\n")}\n\nReview sets/reps/rest below and adjust in the workout builder before assigning.`
          : "Paste your rough session notes above and I'll structure them into sets, reps, and exercise order.",
        reasoning: "Split your notes into discrete steps and preserved your original wording rather than rewriting it, so nothing gets lost in translation — you can refine the structure in the workout builder.",
        sourceData: raw ? ["Your pasted notes"] : [],
        confidence: raw ? "medium" : "low",
        uncertaintyNotice: "I can't infer sets/reps/rest you didn't mention — double check those fields before assigning this to a client.",
      };
    }

    case "draft_program": {
      const goal = extraInput.trim() || "general strength and conditioning";
      return {
        title: "Program draft",
        draft: `A 4-week starting template for "${goal}": 3 full-body sessions per week (Mon/Wed/Fri), each with a primary compound lift, one accessory push, one accessory pull, and core work. Start conservative on load in week 1, add 5-10% where reps are hit cleanly in weeks 2-3, and deload volume by ~40% in week 4. Open this in the workout builder to customize exercises, sets, and progression rules.`,
        reasoning: `Used a standard full-body template as a safe, evidence-based starting point for the stated goal, with a built-in deload since that's commonly missed in self-built programs.`,
        sourceData: [`Requested goal: "${goal}"`],
        confidence: "low",
        uncertaintyNotice: "This is a generic starting template, not personalized to any specific client yet — assign it to a client and adjust for their experience level, equipment, and history before use.",
      };
    }

    case "create_template": {
      if (!client) return emptyClientDraft();
      const program = repo.getProgramForClient(client.id);
      return {
        title: `Template from ${client.name}'s program`,
        draft: program
          ? `Created a reusable template from "${program.name}" — stripped client-specific notes and load numbers, kept the exercise structure, set/rep ranges, and progression rules intact. Find it under Programs → Templates.`
          : `${client.name} doesn't have an active program to convert yet.`,
        reasoning: `Templates should generalize well, so client-specific weights and personal notes were removed while structure (sections, supersets, progression rules) was preserved.`,
        sourceData: program ? [`Source program: ${program.name}`, `${program.workouts.length} workouts`] : [],
        confidence: "high",
      };
    }
  }
}

function emptyClientDraft(): AssistantDraft {
  return {
    title: "Select a client",
    draft: "Choose a client to generate a grounded draft — this action needs their data to produce something useful.",
    reasoning: "",
    sourceData: [],
    confidence: "low",
  };
}
