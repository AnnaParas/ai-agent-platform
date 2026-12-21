import { patchState, signalStore, withHooks, withMethods, withState } from '@ngrx/signals';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface ToastAction {
  readonly label: string;
  readonly run: () => void;
}

export interface Toast {
  readonly id: string;
  readonly tone: ToastTone;
  readonly title: string;
  readonly message?: string;
  readonly action?: ToastAction;
  /** Toasts with the same key replace each other instead of stacking. */
  readonly key?: string;
}

export type ToastInput = Omit<Toast, 'id'> & {
  /** Milliseconds before auto-dismiss; null keeps it until dismissed. */
  readonly duration?: number | null;
};

/** Long enough to read a short message and reach its action (WCAG 2.2.1). */
export const TOAST_DURATION_MS = 6000;
export const MAX_TOASTS = 3;

interface Timer {
  handle: ReturnType<typeof setTimeout> | undefined;
  remaining: number;
  startedAt: number;
}

/**
 * App-wide notifications. Errors stay until the user dismisses them or acts
 * on them; other tones dismiss themselves, with the countdown paused while
 * the user hovers or focuses the toasts.
 */
export const ToastStore = signalStore(
  { providedIn: 'root' },

  withState<{ toasts: readonly Toast[] }>({ toasts: [] }),

  withMethods((store) => {
    const timers = new Map<string, Timer>();
    let paused = false;

    function startTimer(id: string, timer: Timer): void {
      timer.startedAt = Date.now();
      timer.handle = setTimeout(() => dismiss(id), timer.remaining);
    }

    function dismiss(id: string): void {
      clearTimeout(timers.get(id)?.handle);
      timers.delete(id);
      patchState(store, ({ toasts }) => ({ toasts: toasts.filter((toast) => toast.id !== id) }));
    }

    return {
      /** Shows a toast and returns its id. */
      show({ duration, ...input }: ToastInput): string {
        const toast: Toast = { ...input, id: crypto.randomUUID() };
        const replaced = input.key
          ? store.toasts().find((existing) => existing.key === input.key)
          : undefined;
        if (replaced) {
          dismiss(replaced.id);
        }

        patchState(store, ({ toasts }) => ({ toasts: [...toasts, toast] }));

        // Drop the oldest when there are too many to read.
        const overflow = store.toasts().length - MAX_TOASTS;
        for (const old of store.toasts().slice(0, Math.max(overflow, 0))) {
          dismiss(old.id);
        }

        const lifetime = duration === undefined ? defaultDuration(toast.tone) : duration;
        if (lifetime !== null) {
          const timer: Timer = { handle: undefined, remaining: lifetime, startedAt: 0 };
          timers.set(toast.id, timer);
          if (!paused) {
            startTimer(toast.id, timer);
          }
        }
        return toast.id;
      },

      dismiss,

      /** Runs a toast's action, then dismisses it. */
      runAction(id: string): void {
        const toast = store.toasts().find((candidate) => candidate.id === id);
        dismiss(id);
        toast?.action?.run();
      },

      /** Pauses every countdown (pointer or focus is on the toasts). */
      pause(): void {
        if (paused) {
          return;
        }
        paused = true;
        for (const timer of timers.values()) {
          clearTimeout(timer.handle);
          timer.remaining -= Date.now() - timer.startedAt;
        }
      },

      resume(): void {
        if (!paused) {
          return;
        }
        paused = false;
        for (const [id, timer] of timers) {
          startTimer(id, timer);
        }
      },

      /** @internal */
      clearTimers(): void {
        for (const timer of timers.values()) {
          clearTimeout(timer.handle);
        }
        timers.clear();
      },
    };
  }),

  withHooks({
    onDestroy(store) {
      store.clearTimers();
    },
  }),
);

function defaultDuration(tone: ToastTone): number | null {
  return tone === 'error' ? null : TOAST_DURATION_MS;
}
