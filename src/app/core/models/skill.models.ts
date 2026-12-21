/**
 * Agent skill domain types.
 *
 * Option lists are declared once as `as const` tuples; the union types are
 * derived from them, so dropdowns and type checks can never drift apart.
 */

export const SKILL_CATEGORIES = ['Development', 'Analytics', 'Reporting', 'Documentation'] as const;
export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

/** Category filter on the skills page: a category or every category. */
export type SkillCategoryFilter = SkillCategory | 'All';

export const SKILL_ICONS = ['code', 'chart', 'file', 'book'] as const;
export type SkillIcon = (typeof SKILL_ICONS)[number];

/** Each category has its own icon, so the form does not ask for one. */
export const CATEGORY_ICONS: Readonly<Record<SkillCategory, SkillIcon>> = {
  Development: 'code',
  Analytics: 'chart',
  Reporting: 'file',
  Documentation: 'book',
};

export const RESPONSE_FORMATS = ['prose', 'bullets', 'table'] as const;
export type ResponseFormat = (typeof RESPONSE_FORMATS)[number];

/** How the agent behaves while a skill is active. */
export interface SkillSettings {
  readonly responseFormat: ResponseFormat;
  /** Ask the user before running an automated task such as sending a report. */
  readonly requiresConfirmation: boolean;
}

export interface AgentSkill {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: SkillCategory;
  readonly icon: SkillIcon;
  /** Ordered instructions added to the agent's system prompt. */
  readonly instructions: readonly string[];
  readonly settings: SkillSettings;
  readonly enabled: boolean;
  /**
   * Incremented by the server on every write. Sent back with updates so the
   * server can reject a change based on an outdated copy (optimistic
   * concurrency, like an HTTP ETag).
   */
  readonly version: number;
  readonly createdAt: number;
  readonly updatedAt: number;
}

/** The fields a user edits in the skill form; the server owns the rest. */
export type SkillDraft = Pick<
  AgentSkill,
  'name' | 'description' | 'category' | 'icon' | 'instructions' | 'settings'
>;

/** A partial update: any draft field, plus the enabled switch. */
export type SkillChanges = Partial<SkillDraft & Pick<AgentSkill, 'enabled'>>;

/** Validation limits shared by the form and the mock API. */
export const SKILL_LIMITS = {
  nameMaxLength: 60,
  descriptionMaxLength: 180,
  instructionMaxLength: 500,
  minInstructions: 1,
  maxInstructions: 10,
} as const;
