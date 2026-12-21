import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import type { AgentSkill, SkillIcon } from '../../../../core/models/skill.models';

const ICON_CLASSES: Record<SkillIcon, string> = {
  code: 'icon--skill-code',
  chart: 'icon--skill-chart',
  file: 'icon--skill-file',
  book: 'icon--skill-book',
};

/** A skill in the grid, from the Figma "Skill card" component. */
@Component({
  selector: 'app-skill-card',
  templateUrl: './skill-card.html',
  styleUrl: './skill-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.is-disabled]': '!skill().enabled',
    '[attr.aria-busy]': 'saving() || null',
  },
})
export class SkillCard {
  readonly skill = input.required<AgentSkill>();
  /** A write for this skill is on its way to the server. */
  readonly saving = input(false);
  /** Not created on the server yet, so it cannot be changed. */
  readonly isDraft = input(false);

  readonly enabledChange = output<boolean>();
  readonly edit = output<void>();
  readonly remove = output<void>();

  protected readonly iconClass = computed(() => ICON_CLASSES[this.skill().icon]);
  /** Unique per card, for aria-labelledby. */
  protected readonly nameId = computed(() => `skill-name-${this.skill().id}`);

  protected toggle(): void {
    if (!this.isDraft()) {
      this.enabledChange.emit(!this.skill().enabled);
    }
  }

  protected requestEdit(): void {
    if (!this.isDraft()) {
      this.edit.emit();
    }
  }

  protected requestRemove(): void {
    if (!this.isDraft()) {
      this.remove.emit();
    }
  }
}
