import type { AgentSkill, SkillDraft } from '../app/core/models/skill.models';

export const SKILL_DRAFT: SkillDraft = {
  name: 'Risk Reviewer',
  description: 'Flags compliance risks in documents.',
  category: 'Analytics',
  icon: 'chart',
  instructions: ['List every risk with its severity.'],
  settings: { responseFormat: 'table', requiresConfirmation: false },
};

export function makeSkill(overrides: Partial<AgentSkill> = {}): AgentSkill {
  return {
    ...SKILL_DRAFT,
    id: 'skill-1',
    name: 'Code Assistant',
    enabled: true,
    version: 1,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}
