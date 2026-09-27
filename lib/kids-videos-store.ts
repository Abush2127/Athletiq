"use client";

import * as React from "react";
import type { KidsVideo } from "@/lib/data/kids-videos";

// Per-client, per-device state for the kids learning feed: which lessons
// have been watched, YouTube links attached to seeded lessons, and videos a
// parent/coach added. Lives in localStorage for the demo — swap for a
// Supabase table keyed by client_id when a real backend is connected.

interface KidsVideoState {
  watched: string[];
  attached: Record<string, string>;
  custom: KidsVideo[];
}

const EMPTY: KidsVideoState = { watched: [], attached: {}, custom: [] };

const storageKey = (clientId: string) => `forma.kidsVideos.${clientId}`;

function read(clientId: string): KidsVideoState {
  try {
    const raw = window.localStorage.getItem(storageKey(clientId));
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<KidsVideoState>;
    return {
      watched: Array.isArray(parsed.watched) ? parsed.watched : [],
      attached: parsed.attached && typeof parsed.attached === "object" ? parsed.attached : {},
      custom: Array.isArray(parsed.custom) ? parsed.custom : [],
    };
  } catch {
    return EMPTY;
  }
}

export function useKidsVideoState(clientId: string) {
  const [state, setState] = React.useState<KidsVideoState>(EMPTY);

  // localStorage isn't available on the server, so saved progress is
  // restored after mount rather than during the initial render.
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(read(clientId));
  }, [clientId]);

  const update = React.useCallback(
    (fn: (prev: KidsVideoState) => KidsVideoState) => {
      setState((prev) => {
        const next = fn(prev);
        try {
          window.localStorage.setItem(storageKey(clientId), JSON.stringify(next));
        } catch {
          // Storage full or blocked — keep the in-memory state for this visit.
        }
        return next;
      });
    },
    [clientId]
  );

  return {
    ...state,
    toggleWatched: (id: string) =>
      update((s) => ({ ...s, watched: s.watched.includes(id) ? s.watched.filter((w) => w !== id) : [...s.watched, id] })),
    attach: (lessonId: string, youtubeId: string) =>
      update((s) => ({ ...s, attached: { ...s.attached, [lessonId]: youtubeId } })),
    detach: (lessonId: string) =>
      update((s) => ({ ...s, attached: Object.fromEntries(Object.entries(s.attached).filter(([k]) => k !== lessonId)) })),
    addCustom: (video: KidsVideo) => update((s) => ({ ...s, custom: [video, ...s.custom] })),
    removeCustom: (id: string) =>
      update((s) => ({ ...s, custom: s.custom.filter((v) => v.id !== id), watched: s.watched.filter((w) => w !== id) })),
  };
}
