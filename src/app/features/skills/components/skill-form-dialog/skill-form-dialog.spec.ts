import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import type { AgentSkill, SkillDraft } from '../../../../core/models/skill.models';
import { SKILL_LIMITS } from '../../../../core/models/skill.models';
import { makeSkill } from '../../../../../testing/skill-fixtures';
import { SkillFormDialog } from './skill-form-dialog';

describe('SkillFormDialog', () => {
  let fixture: ComponentFixture<SkillFormDialog>;
  let host: HTMLElement;
  let saved: SkillDraft[];
  let closed: number;

  async function render(skill: AgentSkill | null = null, takenNames: string[] = []) {
    fixture = TestBed.createComponent(SkillFormDialog);
    fixture.componentRef.setInput('skill', skill);
    fixture.componentRef.setInput('takenNames', takenNames);
    host = fixture.nativeElement as HTMLElement;
    document.body.append(host);
    saved = [];
    closed = 0;
    fixture.componentInstance.saved.subscribe((draft) => saved.push(draft));
    fixture.componentInstance.closed.subscribe(() => closed++);
    await fixture.whenStable();
  }

  afterEach(() => host.remove());

  const el = <T extends HTMLElement>(selector: string) => host.querySelector(selector) as T;
  const button = (text: string) =>
    [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!;
  const errors = () =>
    [...host.querySelectorAll('.field__error')].map((e) => e.textContent?.trim());

  async function type(selector: string, value: string): Promise<void> {
    const control = el<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector);
    control.value = value;
    control.dispatchEvent(new Event(control instanceof HTMLSelectElement ? 'change' : 'input'));
    control.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function submit(): Promise<void> {
    button(fixture.componentInstance['isEdit']() ? 'Save changes' : 'Create Skill').click();
    await fixture.whenStable();
  }

  async function fillValidForm(): Promise<void> {
    await type('#skill-name', '  Risk Reviewer  ');
    await type('#skill-category', 'Analytics');
    await type('#skill-description', 'Flags compliance risks.');
    await type('#instruction-0', 'List every risk.');
  }

  describe('creating', () => {
    beforeEach(() => render());

    it('opens a modal dialog labelled by its heading, focused on the first field', () => {
      const dialog = el<HTMLDialogElement>('dialog');
      expect(dialog.open).toBe(true);
      expect(el(`#${dialog.getAttribute('aria-labelledby')}`).textContent?.trim()).toBe(
        'Create Skill',
      );
      expect(document.activeElement?.id).toBe('skill-name');
    });

    it('starts with one empty instruction', () => {
      expect(host.querySelectorAll('[id^="instruction-"]:not([id$="-error"])')).toHaveLength(1);
    });

    it('shows every error on submit, links them to the fields and focuses the first', async () => {
      await submit();

      expect(errors()).toEqual([
        'Enter a name for the skill.',
        'Choose a category.',
        'Describe what the skill does.',
        'Write at least one instruction.',
      ]);
      const name = el('#skill-name');
      expect(name.getAttribute('aria-invalid')).toBe('true');
      expect(name.getAttribute('aria-describedby')).toBe('skill-name-error');
      expect(document.activeElement).toBe(name);
      expect(saved).toEqual([]);
    });

    it('treats whitespace as empty', async () => {
      await type('#skill-name', '   ');

      expect(errors()).toContain('Enter a name for the skill.');
    });

    it('rejects a name that is already used, ignoring case', async () => {
      await render(null, ['Code Assistant']);
      await type('#skill-name', 'code assistant');

      expect(errors()).toContain('A skill with this name already exists. Choose a different name.');
    });

    it('emits a trimmed draft with the icon of its category, then closes', async () => {
      await fillValidForm();
      await submit();

      expect(saved).toEqual([
        {
          name: 'Risk Reviewer',
          description: 'Flags compliance risks.',
          category: 'Analytics',
          icon: 'chart',
          instructions: ['List every risk.'],
          settings: { responseFormat: 'prose', requiresConfirmation: false },
        },
      ]);
      expect(el<HTMLDialogElement>('dialog').open).toBe(false);
      expect(closed).toBe(1);
    });
  });

  describe('instructions list', () => {
    beforeEach(() => render());

    const inputs = () => [
      ...host.querySelectorAll<HTMLTextAreaElement>('textarea[id^="instruction-"]'),
    ];

    it('adds an instruction and focuses it', async () => {
      button('Add instruction').click();
      await fixture.whenStable();

      expect(inputs()).toHaveLength(2);
      expect(document.activeElement?.id).toBe('instruction-1');
    });

    it('removes an instruction with a numbered button and keeps focus in the list', async () => {
      await type('#instruction-0', 'First');
      button('Add instruction').click();
      await fixture.whenStable();
      await type('#instruction-1', 'Second');

      (host.querySelector('[aria-label="Remove instruction 1"]') as HTMLButtonElement).click();
      await fixture.whenStable();

      expect(inputs().map((input) => input.value)).toEqual(['Second']);
      expect(document.activeElement?.id).toBe('instruction-0');
    });

    it('cannot remove the last instruction', () => {
      expect(host.querySelector('[aria-label^="Remove instruction"]')).toBeNull();
    });

    it(`stops at ${SKILL_LIMITS.maxInstructions} instructions`, async () => {
      for (let i = 1; i < SKILL_LIMITS.maxInstructions + 2; i++) {
        button('Add instruction').click();
        await fixture.whenStable();
      }

      expect(inputs()).toHaveLength(SKILL_LIMITS.maxInstructions);
      expect(button('Add instruction').getAttribute('aria-disabled')).toBe('true');
    });

    it('keeps the order of instructions in the draft', async () => {
      await fillValidForm();
      button('Add instruction').click();
      await fixture.whenStable();
      await type('#instruction-1', 'Then quote the clause.');
      await submit();

      expect(saved[0]?.instructions).toEqual(['List every risk.', 'Then quote the clause.']);
    });
  });

  describe('editing', () => {
    const skill = makeSkill({
      name: 'Code Assistant',
      category: 'Development',
      description: 'Helps developers.',
      instructions: ['One', 'Two'],
    });

    beforeEach(() => render(skill, ['Code Assistant', 'Data Analyst']));

    it('fills the form from the skill', () => {
      expect(el<HTMLInputElement>('#skill-name').value).toBe('Code Assistant');
      expect(el<HTMLSelectElement>('#skill-category').value).toBe('Development');
      expect(el<HTMLTextAreaElement>('#instruction-1').value).toBe('Two');
      expect(button('Save changes')).toBeDefined();
    });

    it('accepts its own name', async () => {
      await type('#skill-name', 'code assistant');

      expect(errors()).toEqual([]);
    });

    it('closes without saving when nothing changed', async () => {
      await submit();

      expect(saved).toEqual([]);
      expect(closed).toBe(1);
    });
  });

  describe('closing with unsaved changes', () => {
    beforeEach(async () => {
      await render();
      await type('#skill-name', 'Draft name');
    });

    it('asks before discarding, and can go back to editing', async () => {
      button('Cancel').click();
      await fixture.whenStable();

      expect(host.querySelector('[role="alert"]')?.textContent).toContain('Discard your changes?');
      expect(document.activeElement?.id).toBe('keep-editing');
      expect(closed).toBe(0);

      button('Keep editing').click();
      await fixture.whenStable();
      expect(document.activeElement?.id).toBe('skill-name');
    });

    it('treats Escape the same way', async () => {
      const cancel = new Event('cancel', { cancelable: true });
      el('dialog').dispatchEvent(cancel);
      await fixture.whenStable();

      expect(cancel.defaultPrevented).toBe(true);
      expect(host.textContent).toContain('Discard your changes?');
    });

    it('answers the route guard: keep editing stays, discard leaves', async () => {
      const component = fixture.componentInstance;
      expect(component.hasUnsavedChanges()).toBe(true);

      const stay = component.confirmDiscard();
      await fixture.whenStable();
      button('Keep editing').click();
      expect(await stay).toBe(false);

      const leave = component.confirmDiscard();
      await fixture.whenStable();
      button('Discard').click();
      expect(await leave).toBe(true);
      expect(closed).toBe(1);
    });

    it('closes after confirming', async () => {
      button('Cancel').click();
      await fixture.whenStable();
      button('Discard').click();

      expect(closed).toBe(1);
      expect(saved).toEqual([]);
    });
  });
});
