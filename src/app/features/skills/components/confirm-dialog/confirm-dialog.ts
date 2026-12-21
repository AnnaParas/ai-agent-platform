import type { ElementRef } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * Asks the user to confirm a destructive action. Cancel has focus first, so
 * pressing Enter by habit does not destroy anything.
 */
@Component({
  selector: 'app-confirm-dialog',
  template: `
    <dialog
      #dialog
      class="dialog"
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      (close)="onClose()"
    >
      <h2 id="confirm-title" class="dialog__title">{{ heading() }}</h2>
      <p id="confirm-message" class="dialog__message">{{ message() }}</p>
      <div class="dialog__footer">
        <button #cancelButton type="button" class="button button--secondary" (click)="close(false)">
          Cancel
        </button>
        <button type="button" class="button button--danger" (click)="close(true)">
          {{ confirmLabel() }}
        </button>
      </div>
    </dialog>
  `,
  styleUrl: './confirm-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  readonly heading = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Confirm');

  /** Emits once: true when confirmed, false when cancelled or dismissed. */
  readonly decided = output<boolean>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly cancelButton = viewChild.required<ElementRef<HTMLButtonElement>>('cancelButton');
  private confirmed = false;

  constructor() {
    afterNextRender(() => {
      this.dialog().nativeElement.showModal();
      this.cancelButton().nativeElement.focus();
    });
  }

  protected close(confirmed: boolean): void {
    this.confirmed = confirmed;
    this.dialog().nativeElement.close();
  }

  /** Also runs for Escape, which closes the dialog without a button. */
  protected onClose(): void {
    this.decided.emit(this.confirmed);
  }
}
