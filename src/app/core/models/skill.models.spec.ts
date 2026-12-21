import type { AgentSkill, SkillCategory, SkillDraft, SkillIcon } from './skill.models';
import { SKILL_CATEGORIES, SKILL_ICONS } from './skill.models';

const draft: SkillDraft = {
  name: 'Data Analyst',
  description: 'Analyses datasets.',
  category: 'Analytics',
  icon: 'chart',
  instructions: ['Cite the source of every figure.'],
  settings: { responseFormat: 'table', requiresConfirmation: false },
};

describe('skill models', () => {
  it('derives option unions from the option lists', () => {
    const category: SkillCategory = SKILL_CATEGORIES[0];
    const icon: SkillIcon = SKILL_ICONS[0];

    // @ts-expect-error not a known category
    const badCategory: SkillCategory = 'Marketing';
    // @ts-expect-error not a known icon
    const badIcon: SkillIcon = 'rocket';

    expect([category, icon, badCategory, badIcon]).toHaveLength(4);
  });

  it('keeps server-owned fields out of a draft', () => {
    // @ts-expect-error id is assigned by the server
    const withId: SkillDraft = { ...draft, id: 'skill-1' };
    // @ts-expect-error enabled is not edited in the form
    const withEnabled: SkillDraft = { ...draft, enabled: true };

    expect([withId, withEnabled]).toHaveLength(2);
  });

  it('makes skills read-only', () => {
    const skill: AgentSkill = {
      ...draft,
      id: 'skill-1',
      enabled: true,
      version: 1,
      createdAt: 0,
      updatedAt: 0,
    };

    // @ts-expect-error state is immutable; updates create new objects
    skill.enabled = false;
    // @ts-expect-error instruction lists are read-only
    skill.instructions.push('Another instruction');

    expect(skill.id).toBe('skill-1');
  });
});
