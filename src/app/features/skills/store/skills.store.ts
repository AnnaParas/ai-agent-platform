import { computed, effect, inject, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  patchState,
  signalStore,
  type,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import {
  entityConfig,
  removeEntity,
  setAllEntities,
  setEntity,
  updateEntity,
  withEntities,
} from '@ngrx/signals/entities';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import {
  EMPTY,
  Subject,
  catchError,
  concatMap,
  defer,
  exhaustMap,
  finalize,
  pipe,
  takeUntil,
  tap,
} from 'rxjs';
import type { Observable } from 'rxjs';

import { SkillsApi, SkillsApiError } from '../../../core/api/skills-api';
import { AuthStore } from '../../../core/auth/auth.store';
import type {
  AgentSkill,
  SkillCategoryFilter,
  SkillChanges,
  SkillDraft,
} from '../../../core/models/skill.models';
import { ToastStore } from '../../../core/notifications/toast.store';

const skillConfig = entityConfig({
  entity: type<AgentSkill>(),
  collection: 'skill',
});

/** Prefix of ids given to skills that the server has not created yet. */
export const DRAFT_ID_PREFIX = 'draft-';

export type SkillsLoadStatus = 'idle' | 'loading' | 'loaded' | 'error';

interface SkillsState {
  /**
   * Server truth: each skill as the server last confirmed it. The entities
   * hold what the user sees (server truth plus optimistic changes); a
   * failed write restores the entity from here.
   */
  confirmed: Readonly<Record<string, AgentSkill>>;
  /** Number of writes sent or queued per skill id. */
  pendingWrites: Readonly<Record<string, number>>;
  loadStatus: SkillsLoadStatus;
  /** Kept in the store so the filters survive leaving and returning to the page. */
  filter: SkillsFilter;
}

export interface SkillsFilter {
  readonly query: string;
  readonly category: SkillCategoryFilter;
}

export const NO_FILTER: SkillsFilter = { query: '', category: 'All' };

type Operation = 'create' | 'update' | 'delete';

const FAILURE_TITLES: Record<Operation, (name: string) => string> = {
  create: (name) => `Couldn't create “${name}”`,
  update: (name) => `Couldn't save “${name}”`,
  delete: (name) => `Couldn't delete “${name}”`,
};

const ROLLBACK_MESSAGES: Record<Operation, string> = {
  create: 'Nothing was saved. Retry to create it again.',
  update: 'Your change was undone. Check your connection and try again.',
  delete: 'The skill was restored. Check your connection and try again.',
};

export function isDraftId(id: string): boolean {
  return id.startsWith(DRAFT_ID_PREFIX);
}

/**
 * Agent skills with optimistic writes.
 *
 * Every change is applied to the UI at once and sent to the server through
 * one queue, in order. Each request reads the skill's confirmed version when
 * it is sent, so queued writes never conflict with each other, while a
 * change made elsewhere is still detected. When a write fails the skill
 * returns to server truth and an error toast offers to retry the change.
 */
export const SkillsStore = signalStore(
  { providedIn: 'root' },

  withEntities(skillConfig),

  withState<SkillsState>({
    confirmed: {},
    pendingWrites: {},
    loadStatus: 'idle',
    filter: NO_FILTER,
  }),

  withComputed((store) => ({
    /** In creation order, so a skill keeps its place after a rollback. */
    skills: computed(() => [...store.skillEntities()].sort((a, b) => a.createdAt - b.createdAt)),
    pendingIds: computed(
      () =>
        new Set(
          Object.entries(store.pendingWrites())
            .filter(([, count]) => count > 0)
            .map(([id]) => id),
        ),
    ),
  })),

  withComputed((store) => ({
    enabledSkills: computed(() => store.skills().filter((skill) => skill.enabled)),
  })),

  withComputed((store) => ({
    isFiltered: computed(() => {
      const { query, category } = store.filter();
      return query.trim() !== '' || category !== 'All';
    }),
    /** Skills matching the search (name, description, instructions) and category. */
    visibleSkills: computed(() => {
      const { query, category } = store.filter();
      const needle = query.trim().toLocaleLowerCase();
      return store
        .skills()
        .filter(
          (skill) =>
            (category === 'All' || skill.category === category) &&
            (needle === '' ||
              [skill.name, skill.description, ...skill.instructions].some((text) =>
                text.toLocaleLowerCase().includes(needle),
              )),
        );
    }),
    /** Sent with each chat prompt; drafts are not known to the server yet. */
    enabledSkillIds: computed(() =>
      store
        .enabledSkills()
        .map((skill) => skill.id)
        .filter((id) => !isDraftId(id)),
    ),
  })),

  withMethods((store, api = inject(SkillsApi), toasts = inject(ToastStore)) => {
    /**
     * Bumped by reset(). Answers to requests sent before a reset (e.g. by
     * the previous user) are ignored.
     */
    let session = 0;
    const resetting$ = new Subject<void>();

    const pendingCount = (id: string): number => store.pendingWrites()[id] ?? 0;

    function countPending(id: string, change: 1 | -1): void {
      patchState(store, ({ pendingWrites }) => {
        const { [id]: current = 0, ...others } = pendingWrites;
        const next = current + change;
        return { pendingWrites: next > 0 ? { ...others, [id]: next } : others };
      });
    }

    /** Records server truth; shows it unless newer changes are still on their way. */
    function confirm(skill: AgentSkill): void {
      patchState(store, ({ confirmed }) => ({ confirmed: { ...confirmed, [skill.id]: skill } }));
      if (pendingCount(skill.id) === 0) {
        patchState(store, setEntity(skill, skillConfig));
      }
    }

    function forget(id: string): void {
      patchState(store, ({ confirmed }) => ({
        confirmed: Object.fromEntries(Object.entries(confirmed).filter(([key]) => key !== id)),
      }));
      patchState(store, removeEntity(id, skillConfig));
    }

    /** Puts the skill back to server truth (or removes it if the server never had it). */
    function rollback(id: string): void {
      if (pendingCount(id) > 0) {
        // A later write for this skill will settle it.
        return;
      }
      const truth = store.confirmed()[id];
      patchState(store, truth ? setEntity(truth, skillConfig) : removeEntity(id, skillConfig));
    }

    function reportFailure(
      operation: Operation,
      id: string,
      name: string,
      error: unknown,
      retry: () => void,
    ): void {
      const key = `skill:${id}`;

      if (error instanceof SkillsApiError && error.code === 'not-found') {
        forget(id);
        toasts.show({
          key,
          tone: 'warning',
          title: `“${name}” no longer exists`,
          message: 'It was deleted elsewhere, so it has been removed from your list.',
        });
        return;
      }

      if (error instanceof SkillsApiError && error.code === 'conflict' && error.current) {
        confirm(error.current);
        toasts.show({
          key,
          tone: 'warning',
          title: `“${name}” was changed elsewhere`,
          message: 'Your change was not saved. The latest version is now shown.',
          action: { label: 'Apply my change', run: retry },
          duration: null,
        });
        return;
      }

      rollback(id);
      toasts.show({
        key,
        tone: 'error',
        title: FAILURE_TITLES[operation](name),
        message: ROLLBACK_MESSAGES[operation],
        action: { label: 'Retry', run: retry },
      });
    }

    /** Runs writes one at a time, in the order they were made. */
    const writeQueue = new Subject<Observable<unknown>>();
    writeQueue
      .pipe(
        concatMap((write) => write),
        takeUntilDestroyed(),
      )
      .subscribe();

    /** Queues a request for a skill; it is created only when its turn comes. */
    function enqueue<T>(
      id: string,
      request: () => Observable<T>,
      handlers: { success: (result: T) => void; failure: (error: unknown) => void },
    ): void {
      countPending(id, 1);
      const requestSession = session;
      let settled = false;
      const settle = (): void => {
        if (!settled && requestSession === session) {
          settled = true;
          countPending(id, -1);
        }
      };

      writeQueue.next(
        defer(request).pipe(
          tap((result) => {
            if (requestSession !== session) return;
            settle();
            handlers.success(result);
          }),
          catchError((error: unknown) => {
            if (requestSession !== session) return EMPTY;
            settle();
            handlers.failure(error);
            return EMPTY;
          }),
          finalize(settle),
        ),
      );
    }

    const versionOf = (id: string): number => store.confirmed()[id]?.version ?? 0;

    const load = rxMethod<void>(
      pipe(
        tap(() => patchState(store, { loadStatus: 'loading' })),
        exhaustMap(() =>
          api.list().pipe(
            takeUntil(resetting$),
            tap((skills) =>
              patchState(store, setAllEntities([...skills], skillConfig), {
                confirmed: Object.fromEntries(skills.map((skill) => [skill.id, skill])),
                pendingWrites: {},
                loadStatus: 'loaded',
              }),
            ),
            catchError(() => {
              patchState(store, { loadStatus: 'error' });
              toasts.show({
                key: 'skills:load',
                tone: 'error',
                title: "Couldn't load your skills",
                message: 'Check your connection and try again.',
                action: { label: 'Retry', run: () => load() },
              });
              return EMPTY;
            }),
          ),
        ),
      ),
    );

    /** Adds the skill at once under a draft id, then swaps in the server's copy. */
    function create(draft: SkillDraft): void {
      const now = Date.now();
      const draftId = `${DRAFT_ID_PREFIX}${crypto.randomUUID()}`;
      const optimistic: AgentSkill = {
        ...draft,
        id: draftId,
        enabled: true,
        version: 0,
        createdAt: now,
        updatedAt: now,
      };
      patchState(store, setEntity(optimistic, skillConfig));

      enqueue(draftId, () => api.create(draft), {
        success: (created) => {
          // Keep the draft's place in the list: same creation time.
          patchState(store, removeEntity(draftId, skillConfig));
          confirm({ ...created, createdAt: now });
          toasts.show({
            tone: 'success',
            title: 'Skill created',
            message: `“${created.name}” is ready to use.`,
          });
        },
        failure: (error) =>
          reportFailure('create', draftId, draft.name, error, () => create(draft)),
      });
    }

    function update(id: string, changes: SkillChanges): void {
      const skill = store.skillEntityMap()[id];
      if (!skill || isDraftId(id)) {
        return;
      }

      patchState(store, updateEntity({ id, changes }, skillConfig));

      enqueue(id, () => api.update(id, changes, versionOf(id)), {
        success: (saved) => {
          confirm(saved);
          // A switch shows its own result; edits made in a form get a confirmation.
          if (changes.enabled === undefined) {
            toasts.show({
              key: `skill:${id}`,
              tone: 'success',
              title: 'Changes saved',
              message: `“${saved.name}” is up to date.`,
            });
          }
        },
        failure: (error) =>
          reportFailure('update', id, changes.name ?? skill.name, error, () => update(id, changes)),
      });
    }

    function remove(id: string): void {
      const skill = store.skillEntityMap()[id];
      if (!skill || isDraftId(id)) {
        return;
      }

      patchState(store, removeEntity(id, skillConfig));

      enqueue(id, () => api.remove(id, versionOf(id)), {
        success: () => {
          forget(id);
          toasts.show({ key: `skill:${id}`, tone: 'success', title: `“${skill.name}” deleted` });
        },
        failure: (error) => reportFailure('delete', id, skill.name, error, () => remove(id)),
      });
    }

    /** Forgets all skills and pending work (on sign-out or user change). */
    function reset(): void {
      session++;
      resetting$.next();
      patchState(store, setAllEntities([] as AgentSkill[], skillConfig), {
        confirmed: {},
        pendingWrites: {},
        loadStatus: 'idle',
        filter: NO_FILTER,
      });
    }

    return {
      load,
      reset,
      setQuery: (query: string): void =>
        patchState(store, ({ filter }) => ({ filter: { ...filter, query } })),
      setCategory: (category: SkillCategoryFilter): void =>
        patchState(store, ({ filter }) => ({ filter: { ...filter, category } })),
      clearFilter: (): void => patchState(store, { filter: NO_FILTER }),
      create,
      /** Saves the form's fields. Ignored for drafts until the server has created them. */
      update: (id: string, draft: SkillDraft): void => update(id, draft),
      /** Sets rather than flips, so retrying a failed toggle is idempotent. */
      setEnabled: (id: string, enabled: boolean): void => update(id, { enabled }),
      remove,
    };
  }),

  withHooks({
    onInit(store) {
      // Skills are loaded for the signed-in user, and dropped when they sign out.
      const auth = inject(AuthStore);
      let userId = auth.user()?.id ?? null;
      if (userId) {
        store.load();
      }
      effect(() => {
        const current = auth.user()?.id ?? null;
        if (current === userId) {
          return;
        }
        userId = current;
        untracked(() => {
          store.reset();
          if (current) {
            store.load();
          }
        });
      });
    },
  }),
);
