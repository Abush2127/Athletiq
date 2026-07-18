import type { Appointment, Conversation, Message } from "@/lib/types/domain";
import { isoDaysAgo, isoDaysFromNow } from "@/lib/data/rng";

interface MsgSeed {
  from: "trainer" | "client";
  body: string;
  kind?: Message["kind"];
  daysAgo: number;
  hour: number;
  minute?: number;
  unread?: boolean;
}

function buildConversation(
  id: string,
  trainerId: string,
  clientId: string,
  clientName: string,
  trainerUserId: string,
  clientUserId: string,
  trainerName: string,
  seeds: MsgSeed[]
): Conversation {
  const messages: Message[] = seeds.map((s, i) => ({
    id: `${id}_m${i}`,
    conversationId: id,
    senderId: s.from === "trainer" ? trainerUserId : clientUserId,
    senderName: s.from === "trainer" ? trainerName : clientName,
    senderRole: s.from === "trainer" ? "trainer" : "client",
    kind: s.kind ?? "text",
    body: s.body,
    readAt: s.unread ? undefined : isoDaysAgo(s.daysAgo, s.hour + 1),
    createdAt: isoDaysAgo(s.daysAgo, s.hour, s.minute ?? 0),
  }));
  const unreadCount = messages.filter((m) => !m.readAt && m.senderRole === "client").length;
  return {
    id,
    trainerId,
    clientId,
    clientName,
    isAnnouncement: false,
    lastMessageAt: messages[messages.length - 1]!.createdAt,
    unreadCount,
    messages,
  };
}

export const CONVERSATIONS: Conversation[] = [
  buildConversation("conv_sarah", "trainer_jordan", "client_sarah", "Sarah Whitfield", "user_trainer_jordan", "user_client_sarah", "Jordan Reyes", [
    { from: "trainer", body: "Hey Sarah — great job hitting all 3 sessions last week. How did the new circuit format feel?", daysAgo: 4, hour: 9 },
    { from: "client", body: "Loved it! Definitely felt my heart rate up more than the old format. A little sore today lol", daysAgo: 4, hour: 11 },
    { from: "trainer", body: "That's the goal 😄 Soreness should fade by tomorrow. Keep an eye on your protein this week, you were a bit under target.", daysAgo: 4, hour: 11, minute: 5 },
    { from: "client", body: "Will do! Quick question — can I swap Friday's session to Saturday this week? Work trip.", daysAgo: 1, hour: 16, unread: true },
  ]),
  buildConversation("conv_marcus", "trainer_jordan", "client_marcus", "Marcus Johnson", "user_trainer_jordan", "user_client_marcus", "Jordan Reyes", [
    { from: "client", body: "Hit 315x5 on squat today. New PR!", daysAgo: 2, hour: 18, unread: true },
    { from: "trainer", body: "LET'S GO. That's a 10lb jump from last cycle. Bumping next week's top set to 320.", daysAgo: 2, hour: 19 },
    { from: "client", body: "Appreciate you 🙏", daysAgo: 2, hour: 19, minute: 4 },
  ]),
  buildConversation("conv_priya", "trainer_jordan", "client_priya", "Priya Patel", "user_trainer_jordan", "user_client_priya", "Jordan Reyes", [
    { from: "trainer", body: "Hi Priya, noticed you've missed the last couple sessions — everything okay?", daysAgo: 5, hour: 10 },
    { from: "client", body: "Sorry, work has been crazy this month. I'll try to get back on track this week.", daysAgo: 5, hour: 20, unread: true },
  ]),
  buildConversation("conv_tom", "trainer_jordan", "client_tom", "Tom Baxter", "user_trainer_jordan", "user_client_tom", "Jordan Reyes", [
    { from: "trainer", body: "Welcome aboard, Tom! Your first program is live under Programs. Let me know if anything feels unclear.", daysAgo: 8, hour: 9 },
    { from: "client", body: "Thanks! Just finished workout 1, that felt like a solid starting point.", daysAgo: 6, hour: 17 },
    { from: "trainer", body: "Awesome, that's exactly what we want early on. Nice work.", daysAgo: 6, hour: 17, minute: 30 },
  ]),
  buildConversation("conv_elena", "trainer_jordan", "client_elena", "Elena Vasquez", "user_trainer_jordan", "user_client_elena", "Jordan Reyes", [
    { from: "client", body: "Long run felt really strong this weekend — 16 miles at goal pace!", daysAgo: 3, hour: 12 },
    { from: "trainer", body: "That's a huge confidence builder for race day. Let's keep the tempo work consistent this week.", daysAgo: 3, hour: 14 },
  ]),
  buildConversation("conv_james", "trainer_maya", "client_james", "James O'Connor", "user_trainer_maya", "user_client_james", "Maya Chen", [
    { from: "trainer", body: "How's the knee feeling since we paused loaded squats?", daysAgo: 12, hour: 9 },
    { from: "client", body: "Better, thanks. PT cleared me for light work, going to check in once I'm ready to restart.", daysAgo: 11, hour: 15 },
  ]),
  buildConversation("conv_nina", "trainer_maya", "client_nina", "Nina Kowalski", "user_trainer_maya", "user_client_nina", "Maya Chen", [
    { from: "client", body: "365 deadlift felt smooth for a double today, could've gotten a third.", daysAgo: 4, hour: 17 },
    { from: "trainer", body: "Good — let's not chase it, staying disciplined with the plan through week 8 is what wins the meet.", daysAgo: 4, hour: 18, unread: false },
  ]),
  buildConversation("conv_david", "trainer_maya", "client_david", "David Kim", "user_trainer_maya", "user_client_david", "Maya Chen", [
    { from: "trainer", body: "Hey David, just a heads up your card on file was declined for this month's payment. Can you update it when you get a chance?", daysAgo: 3, hour: 10 },
    { from: "client", body: "Oh sorry about that, will update today.", daysAgo: 3, hour: 20, unread: true },
  ]),
  buildConversation("conv_rachel", "trainer_maya", "client_rachel", "Rachel Adams", "user_trainer_maya", "user_client_rachel", "Maya Chen", [
    { from: "client", body: "Core felt noticeably more stable this week during the dead bugs.", daysAgo: 2, hour: 9 },
    { from: "trainer", body: "That's exactly the progress we want to see before we add any real load. Great work staying consistent.", daysAgo: 2, hour: 10 },
  ]),
  buildConversation("conv_chris", "trainer_devon", "client_chris", "Chris Bennett", "user_trainer_devon", "user_client_chris", "Devon Marshall", [
    { from: "trainer", body: "Hey Chris, haven't seen you log in for a while — everything alright? Happy to adjust the plan if life's gotten busy.", daysAgo: 6, hour: 11 },
    { from: "trainer", body: "Just checking in again — no pressure, just want to make sure you're supported.", daysAgo: 2, hour: 11 },
  ]),
  buildConversation("conv_amara", "trainer_devon", "client_amara", "Amara Okafor", "user_trainer_devon", "user_client_amara", "Devon Marshall", [
    { from: "client", body: "Posing practice is getting better, sent you the video from this week.", daysAgo: 1, hour: 20, kind: "video", unread: true },
    { from: "trainer", body: "Got it, reviewing tonight and will send notes.", daysAgo: 1, hour: 21 },
  ]),
  buildConversation("conv_liam", "trainer_devon", "client_liam", "Liam Sullivan", "user_trainer_devon", "user_client_liam", "Devon Marshall", [
    { from: "trainer", body: "Welcome to the program, Liam! Excited to get started. Your first workout is ready whenever you are.", daysAgo: 2, hour: 9 },
  ]),
];

export const SAVED_REPLIES = [
  { id: "sr_1", trainerId: "trainer_jordan", title: "Missed session check-in", body: "Hey! Noticed you missed today's session — no worries at all, life happens. Want to reschedule for later this week?" },
  { id: "sr_2", trainerId: "trainer_jordan", title: "Great check-in", body: "Awesome check-in this week — really proud of the consistency. Keep it up!" },
  { id: "sr_3", trainerId: "trainer_jordan", title: "Payment reminder", body: "Quick heads up — it looks like your latest payment didn't go through. Could you update your card on file when you get a chance?" },
];

export const APPOINTMENTS: Appointment[] = [
  { id: "appt_1", trainerId: "trainer_jordan", clientId: "client_sarah", clientName: "Sarah Whitfield", type: "one_on_one", status: "confirmed", title: "1:1 Coaching Session", startsAt: isoDaysFromNow(0, 9, 0), endsAt: isoDaysFromNow(0, 10, 0), timezone: "America/Chicago", locationType: "online", meetingLink: "https://meet.forma.app/sarah-jordan" },
  { id: "appt_2", trainerId: "trainer_jordan", clientId: "client_marcus", clientName: "Marcus Johnson", type: "one_on_one", status: "confirmed", title: "In-Person Strength Session", startsAt: isoDaysFromNow(0, 11, 30), endsAt: isoDaysFromNow(0, 12, 30), timezone: "America/Chicago", locationType: "in_person", locationAddress: "Downtown Studio" },
  { id: "appt_3", trainerId: "trainer_jordan", clientId: "client_tom", clientName: "Tom Baxter", type: "consultation", status: "confirmed", title: "Onboarding Consultation", startsAt: isoDaysFromNow(0, 14, 0), endsAt: isoDaysFromNow(0, 14, 30), timezone: "America/Chicago", locationType: "online", meetingLink: "https://meet.forma.app/tom-consult" },
  { id: "appt_4", trainerId: "trainer_jordan", clientId: "client_elena", clientName: "Elena Vasquez", type: "one_on_one", status: "confirmed", title: "Running Form Session", startsAt: isoDaysFromNow(0, 16, 30), endsAt: isoDaysFromNow(0, 17, 15), timezone: "America/Chicago", locationType: "in_person", locationAddress: "Downtown Studio" },
  { id: "appt_5", trainerId: "trainer_jordan", clientId: "client_priya", clientName: "Priya Patel", type: "check_in_call", status: "requested", title: "Re-engagement Call", startsAt: isoDaysFromNow(1, 10, 0), endsAt: isoDaysFromNow(1, 10, 20), timezone: "America/Chicago", locationType: "online", meetingLink: "https://meet.forma.app/priya-checkin" },
  { id: "appt_6", trainerId: "trainer_jordan", clientId: "client_marcus", clientName: "Marcus Johnson", type: "one_on_one", status: "confirmed", title: "In-Person Strength Session", startsAt: isoDaysFromNow(2, 11, 30), endsAt: isoDaysFromNow(2, 12, 30), timezone: "America/Chicago", locationType: "in_person", locationAddress: "Downtown Studio", recurrenceRule: "FREQ=WEEKLY" },
  { id: "appt_7", trainerId: "trainer_jordan", clientId: "client_sarah", clientName: "Sarah Whitfield", type: "one_on_one", status: "confirmed", title: "1:1 Coaching Session", startsAt: isoDaysFromNow(3, 9, 0), endsAt: isoDaysFromNow(3, 10, 0), timezone: "America/Chicago", locationType: "online", meetingLink: "https://meet.forma.app/sarah-jordan", recurrenceRule: "FREQ=WEEKLY" },
  { id: "appt_8", trainerId: "trainer_jordan", clientId: undefined, clientName: undefined, type: "consultation", status: "requested", title: "New Lead Consultation — Bailey Munroe", startsAt: isoDaysFromNow(1, 13, 0), endsAt: isoDaysFromNow(1, 13, 30), timezone: "America/Chicago", locationType: "online", meetingLink: "https://meet.forma.app/consult-bailey" },
  { id: "appt_9", trainerId: "trainer_maya", clientId: "client_nina", clientName: "Nina Kowalski", type: "one_on_one", status: "confirmed", title: "Squat Technique Session", startsAt: isoDaysFromNow(0, 8, 0), endsAt: isoDaysFromNow(0, 9, 0), timezone: "America/Chicago", locationType: "in_person", locationAddress: "Downtown Studio" },
  { id: "appt_10", trainerId: "trainer_maya", clientId: "client_rachel", clientName: "Rachel Adams", type: "one_on_one", status: "confirmed", title: "Postpartum Strength Session", startsAt: isoDaysFromNow(0, 12, 0), endsAt: isoDaysFromNow(0, 13, 0), timezone: "America/Chicago", locationType: "in_person", locationAddress: "North Loop Studio" },
  { id: "appt_11", trainerId: "trainer_maya", clientId: "client_david", clientName: "David Kim", type: "check_in_call", status: "confirmed", title: "Monthly Check-In Call", startsAt: isoDaysFromNow(2, 17, 0), endsAt: isoDaysFromNow(2, 17, 20), timezone: "America/Chicago", locationType: "online", meetingLink: "https://meet.forma.app/david-checkin" },
  { id: "appt_12", trainerId: "trainer_devon", clientId: "client_amara", clientName: "Amara Okafor", type: "one_on_one", status: "confirmed", title: "Posing Practice Review", startsAt: isoDaysFromNow(0, 18, 0), endsAt: isoDaysFromNow(0, 18, 45), timezone: "America/Chicago", locationType: "online", meetingLink: "https://meet.forma.app/amara-posing" },
  { id: "appt_13", trainerId: "trainer_devon", clientId: "client_liam", clientName: "Liam Sullivan", type: "consultation", status: "confirmed", title: "Onboarding Consultation", startsAt: isoDaysFromNow(1, 17, 30), endsAt: isoDaysFromNow(1, 18, 0), timezone: "America/Chicago", locationType: "online", meetingLink: "https://meet.forma.app/liam-consult" },
  { id: "appt_past_1", trainerId: "trainer_jordan", clientId: "client_marcus", clientName: "Marcus Johnson", type: "one_on_one", status: "completed", title: "In-Person Strength Session", startsAt: isoDaysAgo(5, 11, 30), endsAt: isoDaysAgo(5, 12, 30), timezone: "America/Chicago", locationType: "in_person", locationAddress: "Downtown Studio" },
  { id: "appt_past_2", trainerId: "trainer_jordan", clientId: "client_priya", clientName: "Priya Patel", type: "one_on_one", status: "no_show", title: "1:1 Coaching Session", startsAt: isoDaysAgo(4, 9, 0), endsAt: isoDaysAgo(4, 10, 0), timezone: "America/Chicago", locationType: "online", meetingLink: "https://meet.forma.app/priya-jordan" },
];
