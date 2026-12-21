import { firstValueFrom } from 'rxjs';
import type { Observable } from 'rxjs';

import { SKILL_DRAFT } from '../../../testing/skill-fixtures';
import { MOCK_LATENCY_MS, MockSkillsApi } from './mock-skills-api';
import type { SkillsApiError } from './skills-api';

describe('MockSkillsApi', () => {
  let api: MockSkillsApi;

  beforeEach(() => {
    jest.useFakeTimers();
    api = new MockSkillsApi();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  async function settle<T>(request: Observable<T>): Promise<T> {
    const result = firstValueFrom(request);
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS);
    return result;
  }

  async function settleError(request: Observable<unknown>): Promise<SkillsApiError> {
    const result = firstValueFrom(request).then(
      () => {
        throw new Error('Expected the request to fail');
      },
      (error: SkillsApiError) => error,
    );
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS);
    return result;
  }

  it('lists the seed skills after the simulated latency', async () => {
    const skills = await settle(api.list());

    expect(skills.map((skill) => skill.name)).toEqual([
      'Code Assistant',
      'Data Analyst',
      'Report Generator',
      'Documentation Writer',
    ]);
  });

  it('creates an enabled skill with server-owned fields', async () => {
    const created = await settle(api.create(SKILL_DRAFT));

    expect(created).toMatchObject({ ...SKILL_DRAFT, enabled: true, version: 1 });
    expect(created.id).toMatch(/^skill-/);
  });

  it('bumps the version on update', async () => {
    const updated = await settle(api.update('skill-code-assistant', { enabled: false }, 1));

    expect(updated).toMatchObject({ enabled: false, version: 2 });
  });

  it('rejects an update based on an outdated version with the current copy', async () => {
    await settle(api.update('skill-code-assistant', { enabled: false }, 1));

    const error = await settleError(api.update('skill-code-assistant', { enabled: true }, 1));

    expect(error.code).toBe('conflict');
    expect(error.current?.version).toBe(2);
  });

  it('reports a missing skill as not-found', async () => {
    const error = await settleError(api.remove('skill-unknown', 1));

    expect(error.code).toBe('not-found');
  });

  it('never shares objects with the caller', async () => {
    const [first] = await settle(api.list());
    (first as { name: string }).name = 'Mutated';

    const [again] = await settle(api.list());
    expect(again?.name).toBe('Code Assistant');
  });

  describe('simulated failures', () => {
    it('fails writes with a network error', async () => {
      api.simulatedFailure.set('network');

      const error = await settleError(api.update('skill-code-assistant', { enabled: false }, 1));

      expect(error.code).toBe('network');
      const [skill] = await settle(api.list());
      expect(skill?.enabled).toBe(true);
    });

    it('simulates a colleague editing the skill first', async () => {
      api.simulatedFailure.set('conflict');

      const error = await settleError(api.update('skill-code-assistant', { enabled: false }, 1));

      expect(error.code).toBe('conflict');
      expect(error.current?.description).toContain('Updated by a colleague');
    });
  });
});
