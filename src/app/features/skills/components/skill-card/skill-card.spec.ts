import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import type { AgentSkill } from '../../../../core/models/skill.models';
import { makeSkill } from '../../../../../testing/skill-fixtures';
import { SkillCard } from './skill-card';

describe('SkillCard', () => {
  let fixture: ComponentFixture<SkillCard>;
  let host: HTMLElement;

  async function render(skill: AgentSkill, options: { isDraft?: boolean; saving?: boolean } = {}) {
    fixture = TestBed.createComponent(SkillCard);
    fixture.componentRef.setInput('skill', skill);
    fixture.componentRef.setInput('isDraft', options.isDraft ?? false);
    fixture.componentRef.setInput('saving', options.saving ?? false);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  const toggle = () => host.querySelector('[role="switch"]') as HTMLButtonElement;
  const button = (text: string) =>
    [...host.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(text)) as
      HTMLButtonElement | undefined;

  it('shows the skill as a heading with its category and description', async () => {
    await render(makeSkill({ name: 'Code Assistant', category: 'Development' }));

    expect(host.querySelector('h3')?.textContent).toContain('Code Assistant');
    expect(host.textContent).toContain('Development');
  });

  it('is a switch named by the skill and its state', async () => {
    await render(makeSkill({ id: 's1', enabled: true }));

    expect(toggle().getAttribute('aria-checked')).toBe('true');
    const ids = toggle().getAttribute('aria-labelledby')?.split(' ') ?? [];
    const name = ids.map((id) => host.querySelector(`#${id}`)?.textContent?.trim()).join(' ');
    expect(name).toBe('Code Assistant Enabled');
  });

  it('asks for the opposite state when the switch is pressed', async () => {
    await render(makeSkill({ enabled: true }));
    const changes: boolean[] = [];
    fixture.componentInstance.enabledChange.subscribe((value) => changes.push(value));

    toggle().click();

    expect(changes).toEqual([false]);
  });

  it('names Edit and Delete after the skill for screen readers', async () => {
    await render(makeSkill({ name: 'Code Assistant' }));

    expect(button('Edit')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Edit Code Assistant');
    expect(button('Delete')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Delete Code Assistant',
    );
  });

  it('shows that a write is pending', async () => {
    await render(makeSkill(), { saving: true });

    expect(host.textContent).toContain('Saving…');
    expect(host.getAttribute('aria-busy')).toBe('true');
  });

  it('cannot be changed while it is a draft, but stays focusable', async () => {
    await render(makeSkill(), { isDraft: true });
    const emitted: string[] = [];
    fixture.componentInstance.enabledChange.subscribe(() => emitted.push('toggle'));
    fixture.componentInstance.edit.subscribe(() => emitted.push('edit'));
    fixture.componentInstance.remove.subscribe(() => emitted.push('remove'));

    toggle().click();
    button('Edit')?.click();
    button('Delete')?.click();

    expect(emitted).toEqual([]);
    expect(toggle().disabled).toBe(false);
    expect(toggle().getAttribute('aria-disabled')).toBe('true');
  });
});
