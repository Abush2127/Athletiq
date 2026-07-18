import type { ClientFile, ClientNote } from "@/lib/types/domain";
import { isoDaysAgo } from "@/lib/data/rng";

export const CLIENT_NOTES: ClientNote[] = [
  { id: "note_1", clientId: "client_sarah", authorId: "user_trainer_jordan", authorName: "Jordan Reyes", body: "Prefers morning sessions. Works long hours Tue/Thu — keep those days lighter.", pinned: true, createdAt: isoDaysAgo(60) },
  { id: "note_2", clientId: "client_sarah", authorId: "user_trainer_jordan", authorName: "Jordan Reyes", body: "Mentioned mild knee discomfort with high step-up volume — swapped to split squats.", pinned: false, createdAt: isoDaysAgo(20) },
  { id: "note_3", clientId: "client_marcus", authorId: "user_trainer_jordan", authorName: "Jordan Reyes", body: "Training for a friendly powerlifting total in the fall. Very coachable, pushes hard — watch for overreaching.", pinned: true, createdAt: isoDaysAgo(90) },
  { id: "note_4", clientId: "client_priya", authorId: "user_trainer_jordan", authorName: "Jordan Reyes", body: "Lower back sensitivity flagged at intake — avoid loaded spinal flexion, cleared for general training otherwise.", pinned: true, createdAt: isoDaysAgo(95) },
  { id: "note_5", clientId: "client_priya", authorId: "user_trainer_jordan", authorName: "Jordan Reyes", body: "Work travel has picked up this month — adherence has dropped, following up personally.", pinned: false, createdAt: isoDaysAgo(5) },
  { id: "note_6", clientId: "client_james", authorId: "user_trainer_maya", authorName: "Maya Chen", body: "PT clearance on file as of 3 weeks ago — light loading only until re-assessed.", pinned: true, createdAt: isoDaysAgo(21) },
  { id: "note_7", clientId: "client_nina", authorId: "user_trainer_maya", authorName: "Maya Chen", body: "April meet is the target — federation is USAPL, weight class 84kg.", pinned: true, createdAt: isoDaysAgo(100) },
  { id: "note_8", clientId: "client_chris", authorId: "user_trainer_devon", authorName: "Devon Marshall", body: "Engagement has dropped sharply — two unanswered check-in messages. Escalating to a phone call.", pinned: true, createdAt: isoDaysAgo(2) },
];

export const CLIENT_FILES: ClientFile[] = [
  { id: "file_1", clientId: "client_sarah", fileName: "Intake Questionnaire.pdf", fileType: "pdf", sizeBytes: 184_000, createdAt: isoDaysAgo(150) },
  { id: "file_2", clientId: "client_sarah", fileName: "Nutrition Guidelines.pdf", fileType: "pdf", sizeBytes: 96_000, createdAt: isoDaysAgo(140) },
  { id: "file_3", clientId: "client_marcus", fileName: "Intake Questionnaire.pdf", fileType: "pdf", sizeBytes: 201_000, createdAt: isoDaysAgo(220) },
  { id: "file_4", clientId: "client_james", fileName: "PT Clearance Letter.pdf", fileType: "pdf", sizeBytes: 88_000, createdAt: isoDaysAgo(21) },
  { id: "file_5", clientId: "client_nina", fileName: "Meet Registration Confirmation.pdf", fileType: "pdf", sizeBytes: 64_000, createdAt: isoDaysAgo(30) },
  { id: "file_6", clientId: "client_rachel", fileName: "OB Clearance Letter.pdf", fileType: "pdf", sizeBytes: 72_000, createdAt: isoDaysAgo(75) },
];
