import { TestBed } from '@angular/core/testing';

import { SkillsApi } from '../../../core/api/skills-api';
import { ToastStore } from '../../../core/notifications/toast.store';
import { ANALYST, signInAs } from '../../../../testing/auth';
import { AuthStore } from '../../../core/auth/auth.store';
import { FakeSkillsApi } from '../../../../testing/fake-skills-api';
import { SKILL_DRAFT, makeSkill } from '../../../../testing/skill-fixtures';
import { DRAFT_ID_PREFIX, SkillsStore } from './skills.store';

const codeAssistant = makeSkill({ id: 'skill-1', name: 'Code Assistant', createdAt: 1 });
const dataAnalyst = makeSkill({
  id: 'skill-2',
  name: 'Data Analyst',
  enabled: false,
  createdAt: 2,
});

describe('SkillsStore', () => {
  let api: FakeSkillsApi;
  let store: InstanceType<typeof SkillsStore>;
  let toasts: InstanceType<typeof ToastStore>;

  beforeEach(() => {
    api = new FakeSkillsApi();
    TestBed.configureTestingModule({ providers: [{ provide: SkillsApi, useValue: api }] });
    signInAs();
    store = TestBed.inject(SkillsStore);
    toasts = TestBed.inject(ToastStore);
  });

  /** Answers the initial list request with the two seed skills. */
  function loadSeed(): void {
    api.succeed([codeAssistant, dataAnalyst]);
  }

  const skill = (id: string) => store.skillEntityMap()[id];
  const lastToast = () => toasts.toasts().at(-1);

  describe('loading', () => {
    it('loads skills on creation and records them as server truth', () => {
      expect(store.loadStatus()).toBe('loading');

      loadSeed();

      expect(store.loadStatus()).toBe('loaded');
      expect(store.skills().map((s) => s.name)).toEqual(['Code Assistant', 'Data Analyst']);
      expect(store.confirmed()['skill-1']).toEqual(codeAssistant);
    });

    it('shows a retry toast when loading fails, and retrying loads again', () => {
      api.fail();

      expect(store.loadStatus()).toBe('error');
      expect(lastToast()?.tone).toBe('error');

      toasts.runAction(lastToast()!.id);
      loadSeed();

      expect(store.loadStatus()).toBe('loaded');
      expect(store.skills()).toHaveLength(2);
    });
  });

  describe('optimistic updates', () => {
    beforeEach(loadSeed);

    it('applies a toggle at once, before the server answers', () => {
      store.setEnabled('skill-2', true);

      expect(skill('skill-2')?.enabled).toBe(true);
      expect(store.pendingIds().has('skill-2')).toBe(true);
      expect(api.lastCall.args).toEqual(['skill-2', { enabled: true }, 1]);
    });

    it('confirms with the server copy on success', () => {
      store.setEnabled('skill-2', true);
      api.succeed({ ...dataAnalyst, enabled: true, version: 2 });

      expect(skill('skill-2')).toEqual({ ...dataAnalyst, enabled: true, version: 2 });
      expect(store.confirmed()['skill-2']?.version).toBe(2);
      expect(store.pendingIds().size).toBe(0);
    });

    it('keeps enabled skill ids in sync for the chat', () => {
      expect(store.enabledSkillIds()).toEqual(['skill-1']);

      store.setEnabled('skill-2', true);

      expect(store.enabledSkillIds()).toEqual(['skill-1', 'skill-2']);
    });
  });

  describe('rollback to server truth', () => {
    beforeEach(loadSeed);

    it('restores the server copy when a toggle fails', () => {
      store.setEnabled('skill-1', false);
      expect(skill('skill-1')?.enabled).toBe(false);

      api.fail('network');

      expect(skill('skill-1')).toEqual(codeAssistant);
      expect(store.pendingIds().size).toBe(0);
    });

    it('restores every edited field when a save fails', () => {
      store.update('skill-1', { ...SKILL_DRAFT, name: 'Renamed' });
      expect(skill('skill-1')?.name).toBe('Renamed');

      api.fail('network');

      expect(skill('skill-1')).toEqual(codeAssistant);
    });

    it('shows an error toast with a Retry action that resends the same change', () => {
      store.setEnabled('skill-1', false);
      api.fail('network');

      const toast = lastToast();
      expect(toast).toMatchObject({ tone: 'error', title: "Couldn't save “Code Assistant”" });
      expect(toast?.action?.label).toBe('Retry');

      toasts.runAction(toast!.id);

      expect(skill('skill-1')?.enabled).toBe(false);
      expect(api.lastCall.args).toEqual(['skill-1', { enabled: false }, 1]);
      expect(toasts.toasts()).toHaveLength(0);
    });

    it('puts a deleted skill back in its place when the delete fails', () => {
      store.remove('skill-1');
      expect(skill('skill-1')).toBeUndefined();

      api.fail('network');

      expect(store.skills().map((s) => s.id)).toEqual(['skill-1', 'skill-2']);
      expect(lastToast()?.title).toBe("Couldn't delete “Code Assistant”");
    });

    it('takes a conflict as the new server truth and offers to reapply the change', () => {
      const theirs = { ...codeAssistant, description: 'Edited by a colleague', version: 2 };
      store.update('skill-1', { ...SKILL_DRAFT, name: 'Mine' });

      api.fail('conflict', theirs);

      expect(skill('skill-1')).toEqual(theirs);
      expect(store.confirmed()['skill-1']).toEqual(theirs);
      expect(lastToast()).toMatchObject({ tone: 'warning' });

      toasts.runAction(lastToast()!.id);
      expect(api.lastCall.args[2]).toBe(2);
    });

    it('removes a skill that was deleted elsewhere', () => {
      store.setEnabled('skill-1', false);
      api.fail('not-found');

      expect(skill('skill-1')).toBeUndefined();
      expect(store.confirmed()['skill-1']).toBeUndefined();
    });
  });

  describe('queued writes', () => {
    beforeEach(loadSeed);

    it('sends writes one at a time, each with the latest confirmed version', () => {
      store.setEnabled('skill-1', false);
      store.setEnabled('skill-1', true);

      expect(api.open).toHaveLength(1);

      api.succeed({ ...codeAssistant, enabled: false, version: 2 });

      expect(api.open).toHaveLength(1);
      expect(api.lastCall.args).toEqual(['skill-1', { enabled: true }, 2]);
    });

    it('does not show an older server answer while a newer change is pending', () => {
      store.setEnabled('skill-1', false);
      store.setEnabled('skill-1', true);

      api.succeed({ ...codeAssistant, enabled: false, version: 2 });

      expect(skill('skill-1')?.enabled).toBe(true);
    });

    it('lets the newest change settle the skill when an older one fails', () => {
      store.setEnabled('skill-1', false);
      store.setEnabled('skill-1', true);

      api.fail('network');
      expect(skill('skill-1')?.enabled).toBe(true);

      api.succeed({ ...codeAssistant, version: 2 });
      expect(skill('skill-1')).toEqual({ ...codeAssistant, version: 2 });
    });
  });

  describe('filtering', () => {
    beforeEach(loadSeed);

    it('matches the search in names, descriptions and instructions, ignoring case', () => {
      store.setQuery('code');
      expect(store.visibleSkills().map((s) => s.id)).toEqual(['skill-1']);

      store.setQuery('SEVERITY');
      expect(store.visibleSkills()).toHaveLength(2);
    });

    it('filters by category and combines with the search', () => {
      store.setCategory('Analytics');
      expect(store.visibleSkills()).toHaveLength(2);

      store.setQuery('data');
      expect(store.visibleSkills().map((s) => s.id)).toEqual(['skill-2']);
      expect(store.isFiltered()).toBe(true);
    });

    it('clears both filters', () => {
      store.setQuery('nothing matches this');
      store.setCategory('Reporting');

      store.clearFilter();

      expect(store.isFiltered()).toBe(false);
      expect(store.visibleSkills()).toHaveLength(2);
    });
  });

  describe('changing user', () => {
    beforeEach(loadSeed);

    it('forgets skills, filters and pending work on sign-out', () => {
      store.setQuery('code');
      store.setEnabled('skill-1', false);

      TestBed.inject(AuthStore).signOut();
      TestBed.tick();

      expect(store.skills()).toEqual([]);
      expect(store.confirmed()).toEqual({});
      expect(store.pendingIds().size).toBe(0);
      expect(store.isFiltered()).toBe(false);
    });

    it("ignores the previous user's late answers", () => {
      store.setEnabled('skill-1', false);
      TestBed.inject(AuthStore).signOut();
      TestBed.tick();

      api.succeed({ ...codeAssistant, enabled: false, version: 2 });

      expect(store.skills()).toEqual([]);
    });

    it('loads again for the next user', () => {
      const calls = api.calls.length;
      TestBed.inject(AuthStore).signOut();
      TestBed.tick();
      signInAs(ANALYST);
      TestBed.tick();

      expect(api.calls.slice(calls).map((call) => call.method)).toEqual(['list']);
    });
  });

  describe('creating', () => {
    beforeEach(loadSeed);

    it('adds a draft at once and swaps in the server copy', () => {
      store.create(SKILL_DRAFT);

      const draft = store.skills().at(-1);
      expect(draft?.id.startsWith(DRAFT_ID_PREFIX)).toBe(true);
      expect(draft?.name).toBe('Risk Reviewer');
      expect(store.enabledSkillIds()).not.toContain(draft?.id);

      api.succeed(makeSkill({ ...SKILL_DRAFT, id: 'skill-3', createdAt: 99 }));

      expect(store.skills().map((s) => s.id)).toEqual(['skill-1', 'skill-2', 'skill-3']);
      expect(lastToast()?.title).toBe('Skill created');
    });

    it('removes the draft when creation fails and can retry with the same details', () => {
      store.create(SKILL_DRAFT);
      api.fail('network');

      expect(store.skills()).toHaveLength(2);

      toasts.runAction(lastToast()!.id);
      expect(api.lastCall).toMatchObject({ method: 'create', args: [SKILL_DRAFT] });
    });

    it('ignores edits to a draft until the server has created it', () => {
      store.create(SKILL_DRAFT);
      const draftId = store.skills().at(-1)!.id;

      store.setEnabled(draftId, false);
      store.remove(draftId);

      expect(api.calls.filter((call) => call.method !== 'list')).toHaveLength(1);
    });
  });
});
