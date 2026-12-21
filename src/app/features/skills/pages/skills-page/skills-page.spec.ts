import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { MockSkillsApi } from '../../../../core/api/mock-skills-api';
import { SkillsApi } from '../../../../core/api/skills-api';
import { signInAs } from '../../../../../testing/auth';
import { FakeSkillsApi } from '../../../../../testing/fake-skills-api';
import { makeSkill } from '../../../../../testing/skill-fixtures';
import { SkillsStore } from '../../store/skills.store';
import { SkillsPage } from './skills-page';

const SKILLS = [
  makeSkill({ id: 'skill-1', name: 'Code Assistant', category: 'Development', createdAt: 1 }),
  makeSkill({
    id: 'skill-2',
    name: 'Data Analyst',
    category: 'Analytics',
    enabled: false,
    createdAt: 2,
  }),
];

describe('SkillsPage', () => {
  let fixture: ComponentFixture<SkillsPage>;
  let host: HTMLElement;
  let api: FakeSkillsApi;

  async function render(providers: unknown[] = []): Promise<void> {
    api = new FakeSkillsApi(SKILLS);
    TestBed.configureTestingModule({
      providers: [{ provide: SkillsApi, useValue: api }, ...(providers as never[])],
    });
    signInAs();
    fixture = TestBed.createComponent(SkillsPage);
    host = fixture.nativeElement as HTMLElement;
    document.body.append(host);
    await fixture.whenStable();
  }

  afterEach(() => host.remove());

  const cards = () =>
    [...host.querySelectorAll('app-skill-card h3')].map((h) => h.textContent?.trim());
  const button = (text: string) =>
    [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
  const summary = () => host.querySelector('[aria-live="polite"]')?.textContent?.trim();

  it('has one h1, then the list under an h2, and a labelled breadcrumb', async () => {
    await render();

    expect([...host.querySelectorAll('h1')].map((h) => h.textContent?.trim())).toEqual([
      'Agent Skills',
    ]);
    expect(host.querySelector('h2')?.textContent?.trim()).toBe('Configured skills');
    expect(host.querySelector('nav')?.getAttribute('aria-label')).toBe('Breadcrumb');
  });

  it('lists the skills with a count of the enabled ones', async () => {
    await render();

    expect(cards()).toEqual(['Code Assistant', 'Data Analyst']);
    expect(summary()).toBe('2 skills · 1 enabled');
  });

  it('filters by search and announces the result count', async () => {
    await render();
    const search = host.querySelector('input[type="search"]') as HTMLInputElement;

    search.value = 'data';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(cards()).toEqual(['Data Analyst']);
    expect(summary()).toBe('Showing 1 of 2 skills · 1 enabled');
  });

  it('offers to clear filters when nothing matches', async () => {
    await render();
    TestBed.inject(SkillsStore).setQuery('zzz');
    await fixture.whenStable();

    button('Clear filters').click();
    await fixture.whenStable();

    expect(cards()).toHaveLength(2);
  });

  it('opens the create dialog', async () => {
    await render();

    button('Create Skill').click();
    await fixture.whenStable();

    expect(host.querySelector('app-skill-form-dialog dialog[open]')).not.toBeNull();
  });

  it('deletes only after confirmation, then focuses the list heading', async () => {
    await render();

    (host.querySelector('app-skill-card .button--text-danger') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(host.querySelector('app-confirm-dialog h2')?.textContent).toBe(
      'Delete “Code Assistant”?',
    );
    expect(cards()).toHaveLength(2);

    button('Delete skill').click();
    await fixture.whenStable();

    expect(cards()).toEqual(['Data Analyst']);
    expect(api.lastCall).toMatchObject({ method: 'remove', args: ['skill-1', 1] });
    expect(document.activeElement?.id).toBe('skills-heading');
  });

  it('keeps the skill when deletion is cancelled', async () => {
    await render();

    (host.querySelector('app-skill-card .button--text-danger') as HTMLButtonElement).click();
    await fixture.whenStable();
    button('Cancel').click();
    await fixture.whenStable();

    expect(cards()).toHaveLength(2);
    expect(host.querySelector('app-confirm-dialog')).toBeNull();
  });

  it('hides the demo controls unless the mock server is in use', async () => {
    await render();

    expect(host.textContent).not.toContain('Demo: server responses');
  });

  it('switches the mock server failure mode from the demo controls', async () => {
    const mock = new MockSkillsApi();
    await render([{ provide: MockSkillsApi, useValue: mock }]);

    (host.querySelector('input[value="network"]') as HTMLInputElement).click();

    expect(mock.simulatedFailure()).toBe('network');
  });
});
