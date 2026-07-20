"use client";

import * as React from "react";
import * as repo from "@/lib/data/repo";
import type { AppUser, UserRole } from "@/lib/types/domain";

// Demo-mode "session": there is no live Supabase auth wired up in this
// sandbox, so identity is a local, swappable pointer into the seeded
// dataset. Swapping to real Supabase auth means replacing this provider's
// internals only — every screen consumes `useSession()`, never the seed
// data or `document.cookie` directly.

interface SessionContextValue {
  user: AppUser;
  role: UserRole;
  trainerId?: string;
  clientId?: string;
  /** True for a client with no coach — the fully self-guided experience. */
  isIndividual: boolean;
  switchUser: (userId: string) => void;
  availableUsers: AppUser[];
}

const SessionContext = React.createContext<SessionContextValue | null>(null);

const STORAGE_KEY = "forma.demo.userId";
const DEFAULT_USER_ID = "user_trainer_jordan";

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = React.useState(DEFAULT_USER_ID);

  // localStorage isn't available on the server, so the persisted demo user
  // is restored after mount rather than during the initial render.
  React.useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (stored && repo.getUser(stored)) setUserId(stored);
  }, []);

  const switchUser = React.useCallback((id: string) => {
    setUserId(id);
    if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, id);
  }, []);

  const value = React.useMemo<SessionContextValue>(() => {
    const user = repo.getUser(userId) ?? repo.getUser(DEFAULT_USER_ID)!;
    const trainerProfile = repo.getTrainers().find((t) => t.user.id === user.id)?.profile;
    const client = repo.getAnyClient((c) => c.userId === user.id);
    return {
      user,
      role: user.role,
      trainerId: trainerProfile?.id,
      clientId: client?.id,
      isIndividual: !!client && !client.trainerId,
      switchUser,
      availableUsers: repo.seed.ALL_USERS,
    };
  }, [userId, switchUser]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = React.useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
