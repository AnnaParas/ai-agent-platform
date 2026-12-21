import type { ElementRef } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { MockSkillsApi } from '../../../../core/api/mock-skills-api';
import type { HasUnsavedChanges } from '../../../../core/auth/auth.guards';
import type { SimulatedFailure } from '../../../../core/api/mock-skills-api';
import { SKILL_CATEGORIES } from '../../../../core/models/skill.models';
import type {
  AgentSkill,
  SkillCategoryFilter,
  SkillDraft,
} from '../../../../core/models/skill.models';
import { ConfirmDialog } from '../../components/confirm-dialog/confirm-dialog';
import { SkillCard } from '../../components/skill-card/skill-card';
import { SkillFormDialog } from '../../components/skill-form-dialog/skill-form-dialog';
import { SkillsStore, isDraftId } from '../../store/skills.store';

const SIMULATIONS: readonly { value: SimulatedFailure; label: string }[] = [
  { value: 'none', label: 'Normal' },
  { value: 'network', label: 'Network failure' },
  { value: 'conflict', label: 'Edited by someone else' },
];

/** Container: connects the skills store to the cards and dialogs. */
@Component({
  selector: 'app-skills-page',
  imports: [SkillCard, SkillFormDialog, ConfirmDialog],
  templateUrl: './skills-page.html',
  styleUrl: './skills-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:beforeunload)': 'onBeforeUnload($event)',
  },
})
export class SkillsPage implements HasUnsavedChanges {
  protected readonly store = inject(SkillsStore);
  /** Only present with the mock backend; powers the demo controls. */
  protected readonly mockApi = inject(MockSkillsApi, { optional: true });
  private readonly injector = inject(Injector);
  private readonly listHeading = viewChild.required<ElementRef<HTMLElement>>('listHeading');
  private readonly formDialog = viewChild(SkillFormDialog);

  protected readonly categories = SKILL_CATEGORIES;
  protected readonly simulations = SIMULATIONS;
  protected readonly isDraftId = isDraftId;

  /** The skill being edited, 'new' while creating, null when the form is closed. */
  protected readonly formTarget = signal<AgentSkill | 'new' | null>(null);
  protected readonly deleteTarget = signal<AgentSkill | null>(null);

  protected readonly editingSkill = computed(() => {
    const target = this.formTarget();
    return target === 'new' ? null : target;
  });
  protected readonly takenNames = computed(() => this.store.skills().map((skill) => skill.name));

  protected readonly summary = computed(() => {
    const total = this.store.skills().length;
    const enabled = this.store.enabledSkills().length;
    const skills = `${total} ${total === 1 ? 'skill' : 'skills'}`;
    return this.store.isFiltered()
      ? `Showing ${this.store.visibleSkills().length} of ${skills} · ${enabled} enabled`
      : `${skills} · ${enabled} enabled`;
  });

  hasUnsavedChanges(): boolean {
    return this.formDialog()?.hasUnsavedChanges() ?? false;
  }

  confirmDiscard(): Promise<boolean> {
    return this.formDialog()?.confirmDiscard() ?? Promise.resolve(true);
  }

  /** Reloading or closing the tab: the browser shows its own warning. */
  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges()) {
      event.preventDefault();
    }
  }

  protected onSearch(event: Event): void {
    this.store.setQuery((event.target as HTMLInputElement).value);
  }

  protected onCategory(event: Event): void {
    this.store.setCategory((event.target as HTMLSelectElement).value as SkillCategoryFilter);
  }

  protected save(draft: SkillDraft): void {
    const target = this.formTarget();
    if (target === 'new') {
      this.store.create(draft);
    } else if (target) {
      this.store.update(target.id, draft);
    }
  }

  protected onDeleteDecided(confirmed: boolean): void {
    const skill = this.deleteTarget();
    this.deleteTarget.set(null);
    if (confirmed && skill) {
      this.store.remove(skill.id);
      // Its Delete button is gone; move focus to the list instead of the page body.
      afterNextRender(() => this.listHeading().nativeElement.focus(), {
        injector: this.injector,
      });
    }
  }

  protected simulate(value: SimulatedFailure): void {
    this.mockApi?.simulatedFailure.set(value);
  }
}
