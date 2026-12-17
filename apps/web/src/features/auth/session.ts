import type { Session, SessionUser } from '@europass/shared';
import { useSyncExternalStore } from 'react';
import { refreshSession, setAccessToken, setSessionLostHandler } from '@/lib/api';
import { ApiError } from '@/lib/api-error';

/** undefined: not known yet. null: signed out. */
let current: SessionUser | null | undefined;
let loading: Promise<SessionUser | null> | null = null;
const listeners = new Set<() => void>();
const endListeners = new Set<() => void>();

function set(user: SessionUser | null | undefined): void {
  current = user;
  for (const listener of listeners) listener();
}

export function startSession(session: Session): void {
  setAccessToken(session.accessToken);
  set(session.user);
}

export function endSession(): void {
  setAccessToken(null);
  set(null);
  for (const listener of endListeners) listener();
}

/** Runs when someone signs out or the server ends their session. */
export function onSessionEnded(listener: () => void): () => void {
  endListeners.add(listener);
  return () => endListeners.delete(listener);
}

setSessionLostHandler(endSession);

/** Who is signed in. After a page load this asks the server, using the refresh cookie. */
export async function getSessionUser(): Promise<SessionUser | null> {
  if (current !== undefined) return current;
  loading ??= refreshSession()
    .then(({ user }) => {
      set(user);
      return user;
    })
    .catch((error: unknown) => {
      const { status } = ApiError.from(error);
      // Only a definite "no" means signed out. An unreachable server is an error to retry.
      if (status !== 401 && status !== 403) throw error;
      set(null);
      return null;
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** For screens behind the sign-in guard, where there is always a user. */
export function useSessionUser(): SessionUser {
  const user = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => lastUser(),
  );
  if (!user) throw new Error('useSessionUser needs a signed-in user');
  return user;
}

// While the router moves away after signing out, the screen being left still renders once more.
let previous: SessionUser | null = null;
function lastUser(): SessionUser | null {
  if (current) previous = current;
  return previous;
}

export function resetSessionForTests(): void {
  current = undefined;
  previous = null;
  loading = null;
  setAccessToken(null);
}
