import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

export const PROMPT_MAX_LENGTH = 4000;

/**
 * Prompt input. One action button switches between Send and Stop, so focus
 * stays on it when streaming starts or ends.
 */
@Component({
  selector: 'app-chat-composer',
  imports: [ReactiveFormsModule],
  templateUrl: './chat-composer.html',
  styleUrl: './chat-composer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatComposer {
  readonly isStreaming = input(false);
  readonly send = output<string>();
  readonly stop = output();

  protected readonly maxLength = PROMPT_MAX_LENGTH;
  protected readonly prompt = new FormControl('', {
    nonNullable: true,
    validators: [Validators.maxLength(PROMPT_MAX_LENGTH)],
  });

  private readonly promptValue = toSignal(this.prompt.valueChanges, { initialValue: '' });

  protected readonly canSend = computed(
    () =>
      !this.isStreaming() &&
      this.promptValue().trim().length > 0 &&
      this.promptValue().length <= PROMPT_MAX_LENGTH,
  );

  protected onKeydown(event: KeyboardEvent): void {
    // Enter sends; Shift+Enter adds a line; ignore Enter while an IME is composing.
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      this.submit();
    }
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    if (this.isStreaming()) {
      this.stop.emit();
    } else {
      this.submit();
    }
  }

  private submit(): void {
    if (!this.canSend()) {
      return;
    }
    this.send.emit(this.prompt.value.trim());
    this.prompt.reset();
  }
}
