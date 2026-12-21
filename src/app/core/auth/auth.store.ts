import { computed } from '@angular/core';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';

import type { Permission, User } from './auth.models';
import { isUser } from './auth.models';

/** Session-scoped, so closing the browser tab signs the user out. */
export const SESSION_KEY = 'aap.session';

function restoreSession(): User | null {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null');
    return isUser(stored) ? stored : null;
  } catch {
    return null;
  }
}

/**
 * The signed-in user (mock). Guards and views read it; nothing else stores
 * identity. Route guards are a UX layer only: a real backend must check
 * the same permissions on every request.
 */
export const AuthStore = signalStore(
  { providedIn: 'root' },

  withState<{ user: User | null }>(() => ({ user: restoreSession() })),

  withComputed((store) => ({
    isAuthenticated: computed(() => store.user() !== null),
  })),

  withMethods((store) => ({
    hasPermission(permission: Permission): boolean {
      return store.user()?.permissions.includes(permission) ?? false;
    },

    signIn(user: User): void {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
      patchState(store, { user });
    },

    signOut(): void {
      sessionStorage.removeItem(SESSION_KEY);
      patchState(store, { user: null });
    },
  })),
);
