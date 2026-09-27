// Kids learning shorts — a curated, kid-safe feed of short movement lessons.
//
// Videos play from YouTube via the privacy-enhanced youtube-nocookie.com
// embed. The seeded lessons ship without a YouTube ID because this sandbox
// can't reach YouTube to verify links; they render the on-brand placeholder
// plus the lesson's cues until a parent or coach attaches a real Short
// (see the "Add a video" flow on /app/learn). Any lesson with a `youtubeId`
// plays inline.

export type KidsVideoCategory = "warm-up" | "movement" | "ball-skills" | "balance" | "healthy-habits";

export interface KidsVideo {
  id: string;
  title: string;
  category: KidsVideoCategory;
  /** Inclusive age band the lesson is pitched at. */
  ages: [number, number];
  durationSec: number;
  description: string;
  /** Three short, kid-friendly takeaways shown under the video. */
  cues: string[];
  /** Movement pattern used for the placeholder art when no video is attached. */
  movementPattern: string;
  youtubeId?: string;
  /** True for videos a parent/coach added on this device. */
  isCustom?: boolean;
}

export const KIDS_VIDEO_CATEGORIES: Array<{ value: KidsVideoCategory; label: string; emoji: string }> = [
  { value: "warm-up", label: "Warm-ups", emoji: "🔥" },
  { value: "movement", label: "Move better", emoji: "🦘" },
  { value: "ball-skills", label: "Ball skills", emoji: "⚽" },
  { value: "balance", label: "Balance", emoji: "🦩" },
  { value: "healthy-habits", label: "Healthy habits", emoji: "🥦" },
];

export const KIDS_VIDEOS: KidsVideo[] = [
  {
    id: "kv_animal_warmup",
    title: "Animal walk warm-up",
    category: "warm-up",
    ages: [5, 9],
    durationSec: 45,
    description: "Bear crawls, frog jumps and crab walks to wake up the whole body.",
    cues: ["Bear: hands and feet, knees just off the floor", "Frog: squat low, then spring up high", "Crab: tummy up, hips off the ground"],
    movementPattern: "carry",
  },
  {
    id: "kv_jumping_jacks",
    title: "Jumping jacks, the right way",
    category: "warm-up",
    ages: [5, 12],
    durationSec: 30,
    description: "Land soft, keep a steady rhythm and count out loud to twenty.",
    cues: ["Land on the balls of your feet", "Arms go all the way up", "Breathe and count out loud"],
    movementPattern: "lunge",
  },
  {
    id: "kv_superhero_squat",
    title: "Superhero squat",
    category: "movement",
    ages: [6, 12],
    durationSec: 40,
    description: "Sit back like there's an invisible chair, then stand up tall like a superhero.",
    cues: ["Feet shoulder-width, toes a little out", "Sit back into the invisible chair", "Stand tall — superhero pose!"],
    movementPattern: "squat",
  },
  {
    id: "kv_plank_challenge",
    title: "Plank challenge",
    category: "movement",
    ages: [8, 12],
    durationSec: 35,
    description: "Build a strong middle — hold a straight line like a surfboard.",
    cues: ["Elbows under shoulders", "Straight line from head to heels", "Squeeze your tummy and bottom"],
    movementPattern: "isolation",
  },
  {
    id: "kv_dribble_basics",
    title: "Dribble like a pro",
    category: "ball-skills",
    ages: [7, 12],
    durationSec: 50,
    description: "Use fingertips, not palms, and keep the ball below your waist.",
    cues: ["Fingertips push the ball", "Eyes up, not on the ball", "Keep it low and close"],
    movementPattern: "push",
  },
  {
    id: "kv_catch_throw",
    title: "Catch & throw with a partner",
    category: "ball-skills",
    ages: [5, 10],
    durationSec: 45,
    description: "Make a target with your hands and step toward your partner as you throw.",
    cues: ["Hands make a big W target", "Step with the opposite foot", "Follow through to your partner"],
    movementPattern: "rotation",
  },
  {
    id: "kv_flamingo_balance",
    title: "Flamingo balance",
    category: "balance",
    ages: [5, 10],
    durationSec: 30,
    description: "Stand on one leg like a flamingo — can you close your eyes?",
    cues: ["Pick a spot to stare at", "Arms out like wings", "Switch legs after ten seconds"],
    movementPattern: "lunge",
  },
  {
    id: "kv_hop_scotch",
    title: "Hopscotch hops",
    category: "balance",
    ages: [5, 9],
    durationSec: 40,
    description: "Single and double hops to build springy ankles and quick feet.",
    cues: ["Land quietly like a ninja", "Knees soft when you land", "Look ahead to the next square"],
    movementPattern: "hinge",
  },
  {
    id: "kv_water_break",
    title: "Why water breaks matter",
    category: "healthy-habits",
    ages: [5, 12],
    durationSec: 35,
    description: "Your muscles are mostly water — sip before, during and after playing.",
    cues: ["Sip a little, often", "Drink before you're thirsty", "Water beats sugary drinks"],
    movementPattern: "isolation",
  },
  {
    id: "kv_cool_down",
    title: "Cool-down stretch",
    category: "healthy-habits",
    ages: [5, 12],
    durationSec: 55,
    description: "Slow breaths and gentle stretches to help your body recover.",
    cues: ["Breathe in for 4, out for 4", "Stretch gently — never bounce", "Hold each stretch for 10 seconds"],
    movementPattern: "pull",
  },
];

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extracts an 11-character YouTube video ID from a pasted link or bare ID.
 * Accepts watch, youtu.be, /shorts/, /embed/, /live/ and youtube-nocookie
 * URLs. Returns null for anything that isn't a YouTube video.
 */
export function parseYouTubeId(input: string): string | null {
  const raw = input.trim();
  if (YOUTUBE_ID.test(raw)) return raw;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let candidate: string | null = null;
  if (host === "youtu.be") {
    candidate = url.pathname.split("/")[1] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [first, second] = url.pathname.split("/").filter(Boolean);
    if (first === "watch") candidate = url.searchParams.get("v");
    else if (first === "shorts" || first === "embed" || first === "live") candidate = second ?? null;
  }
  return candidate && YOUTUBE_ID.test(candidate) ? candidate : null;
}

/** Privacy-enhanced embed URL: no cookies until play, no unrelated suggestions. */
export function youTubeEmbedUrl(id: string, { autoplay = true } = {}): string {
  const params = new URLSearchParams({
    autoplay: autoplay ? "1" : "0",
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
    iv_load_policy: "3",
  });
  return `https://www.youtube-nocookie.com/embed/${id}?${params.toString()}`;
}

export function youTubeThumbnailUrl(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

export function formatVideoDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
