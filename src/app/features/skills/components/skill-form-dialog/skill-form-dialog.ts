import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { OnInit, ElementRef } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import type { AbstractControl, FormControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import {
  CATEGORY_ICONS,
  RESPONSE_FORMATS,
  SKILL_CATEGORIES,
  SKILL_LIMITS,
} from '../../../../core/models/skill.models';
import type {
  AgentSkill,
  ResponseFormat,
  SkillCategory,
  SkillDraft,
} from '../../../../core/models/skill.models';

export const RESPONSE_FORMAT_LABELS: Readonly<Record<ResponseFormat, string>> = {
  prose: 'Paragraphs',
  bullets: 'Bullet points',
  table: 'Table',
};

/** Fails for empty or whitespace-only text; `required` alone accepts "   ". */
export const notBlank: ValidatorFn = (control) =>
  typeof control.value === 'string' && control.value.trim() === '' ? { required: true } : null;

/**
 * Create or edit a skill in a native modal <dialog>: the browser provides the
 * focus trap, Escape, an inert background and focus return on close.
 */
@Component({
  selector: 'app-skill-form-dialog',
  imports: [ReactiveFormsModule],
  templateUrl: './skill-form-dialog.html',
  styleUrl: './skill-form-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkillFormDialog implements OnInit {
  /** The skill to edit, or null to create one. */
  readonly skill = input<AgentSkill | null>(null);
  /** Names already in use, for the duplicate check. */
  readonly takenNames = input<readonly string[]>([]);

  readonly saved = output<SkillDraft>();
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly injector = inject(Injector);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly categories = SKILL_CATEGORIES;
  protected readonly responseFormats = RESPONSE_FORMATS;
  protected readonly formatLabels = RESPONSE_FORMAT_LABELS;
  protected readonly limits = SKILL_LIMITS;

  protected readonly isEdit = computed(() => this.skill() !== null);
  /** The user tried to submit; show every error, not only touched ones. */
  protected readonly submitted = signal(false);
  /** Asking whether to throw away unsaved changes. */
  protected readonly confirmingDiscard = signal(false);
  /** Bumped on edits to the instruction list so the template re-reads it. */
  private readonly instructionsVersion = signal(0);

  private readonly uniqueName: ValidatorFn = (
    control: AbstractControl,
  ): ValidationErrors | null => {
    const name = String(control.value).trim().toLocaleLowerCase();
    const own = this.skill()?.name.toLocaleLowerCase();
    const taken = this.takenNames().some(
      (existing) => existing.toLocaleLowerCase() === name && existing.toLocaleLowerCase() !== own,
    );
    return taken ? { duplicate: true } : null;
  };

  protected readonly form = this.fb.group({
    name: ['', [notBlank, Validators.maxLength(SKILL_LIMITS.nameMaxLength), this.uniqueName]],
    category: this.fb.control<SkillCategory | ''>('', Validators.required),
    description: ['', [notBlank, Validators.maxLength(SKILL_LIMITS.descriptionMaxLength)]],
    instructions: this.fb.array<FormControl<string>>([]),
    settings: this.fb.group({
      responseFormat: this.fb.control<ResponseFormat>('prose'),
      requiresConfirmation: false,
    }),
  });

  protected readonly instructionCount = computed(() => {
    this.instructionsVersion();
    return this.form.controls.instructions.length;
  });
  protected readonly atInstructionLimit = computed(
    () => this.instructionCount() >= SKILL_LIMITS.maxInstructions,
  );

  constructor() {
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      dialog.showModal();
      // Start on the first field rather than the close button.
      dialog.querySelector<HTMLElement>('#skill-name')?.focus();
    });
  }

  ngOnInit(): void {
    const skill = this.skill();
    const instructions = skill?.instructions.length ? skill.instructions : [''];
    for (const text of instructions) {
      this.form.controls.instructions.push(this.instructionControl(text));
    }
    if (skill) {
      this.form.patchValue({
        name: skill.name,
        category: skill.category,
        description: skill.description,
        settings: { ...skill.settings },
      });
    }
  }

  protected get instructions(): readonly FormControl<string>[] {
    return this.form.controls.instructions.controls;
  }

  protected showError(control: AbstractControl): boolean {
    return control.invalid && (control.touched || this.submitted());
  }

  protected nameError(): string {
    const errors = this.form.controls.name.errors ?? {};
    if (errors['required']) return 'Enter a name for the skill.';
    if (errors['maxlength']) return `Use ${SKILL_LIMITS.nameMaxLength} characters or fewer.`;
    return 'A skill with this name already exists. Choose a different name.';
  }

  protected descriptionError(): string {
    return this.form.controls.description.hasError('required')
      ? 'Describe what the skill does.'
      : `Use ${SKILL_LIMITS.descriptionMaxLength} characters or fewer.`;
  }

  protected instructionError(control: AbstractControl): string {
    if (control.hasError('required')) {
      return this.instructionCount() > SKILL_LIMITS.minInstructions
        ? 'Write the instruction, or remove it.'
        : 'Write at least one instruction.';
    }
    return `Use ${SKILL_LIMITS.instructionMaxLength} characters or fewer.`;
  }

  protected addInstruction(): void {
    if (this.atInstructionLimit()) {
      return;
    }
    this.form.controls.instructions.push(this.instructionControl(''));
    this.form.markAsDirty();
    this.instructionsVersion.update((v) => v + 1);
    this.focusLater(`#instruction-${this.instructionCount() - 1}`);
  }

  protected removeInstruction(index: number): void {
    if (this.instructionCount() <= SKILL_LIMITS.minInstructions) {
      return;
    }
    this.form.controls.instructions.removeAt(index);
    this.form.markAsDirty();
    this.instructionsVersion.update((v) => v + 1);
    // Focus the instruction that moved into this place, or the new last one.
    this.focusLater(`#instruction-${Math.min(index, this.instructionCount() - 1)}`);
  }

  protected submit(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      this.focusLater('[aria-invalid="true"]');
      return;
    }

    if (this.isEdit() && !this.form.dirty) {
      this.close();
      return;
    }

    const value = this.form.getRawValue();
    const category = value.category as SkillCategory;
    this.saved.emit({
      name: value.name.trim(),
      description: value.description.trim(),
      category,
      icon: CATEGORY_ICONS[category],
      instructions: value.instructions.map((text) => text.trim()),
      settings: value.settings,
    });
    this.close();
  }

  /** Settles the pending "leave the page?" question, if any. */
  private resolveDiscard: ((discard: boolean) => void) | null = null;

  /** True when closing now would lose input. */
  hasUnsavedChanges(): boolean {
    return this.form.dirty;
  }

  /**
   * Asks inside the dialog whether to throw the changes away; used by the
   * route guard when the user navigates away (e.g. with Back).
   */
  confirmDiscard(): Promise<boolean> {
    this.resolveDiscard?.(false);
    this.askToDiscard();
    return new Promise((resolve) => (this.resolveDiscard = resolve));
  }

  /** Cancel button, close button and Escape all come here. */
  protected requestClose(event?: Event): void {
    event?.preventDefault();
    if (this.form.dirty && !this.confirmingDiscard()) {
      this.askToDiscard();
      return;
    }
    this.discard();
  }

  protected keepEditing(): void {
    this.confirmingDiscard.set(false);
    this.settleDiscard(false);
    this.focusLater('#skill-name');
  }

  protected discard(): void {
    this.settleDiscard(true);
    this.close();
  }

  private askToDiscard(): void {
    this.confirmingDiscard.set(true);
    this.focusLater('#keep-editing');
  }

  private settleDiscard(discard: boolean): void {
    this.resolveDiscard?.(discard);
    this.resolveDiscard = null;
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  private instructionControl(text: string): FormControl<string> {
    return this.fb.control(text, [
      notBlank,
      Validators.maxLength(SKILL_LIMITS.instructionMaxLength),
    ]);
  }

  private focusLater(selector: string): void {
    afterNextRender(
      () => this.dialog().nativeElement.querySelector<HTMLElement>(selector)?.focus(),
      { injector: this.injector },
    );
  }
}
