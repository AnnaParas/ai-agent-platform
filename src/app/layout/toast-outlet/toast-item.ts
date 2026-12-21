import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { Toast, ToastTone } from '../../core/notifications/toast.store';

const ICONS: Record<ToastTone, string> = {
  info: 'icon--info',
  success: 'icon--check',
  warning: 'icon--warning',
  error: 'icon--error',
};

/** One toast, as in the Figma "Toast notification" component, plus an optional action. */
@Component({
  selector: 'app-toast-item',
  template: `
    @let item = toast();
    <span class="icon toast__icon" [class]="icon()" aria-hidden="true"></span>
    <div class="toast__copy">
      <p class="toast__title">{{ item.title }}</p>
      @if (item.message) {
        <p class="toast__message">{{ item.message }}</p>
      }
      @if (item.action; as action) {
        <button type="button" class="toast__action" (click)="actionSelected.emit()">
          {{ action.label }}
        </button>
      }
    </div>
    <button
      type="button"
      class="toast__close"
      aria-label="Dismiss notification"
      (click)="dismissed.emit()"
    >
      <span class="icon icon--close" aria-hidden="true"></span>
    </button>
  `,
  styleUrl: './toast-item.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'toast',
    '[class]': "'toast--' + toast().tone",
  },
})
export class ToastItem {
  readonly toast = input.required<Toast>();
  readonly actionSelected = output();
  readonly dismissed = output();

  protected icon(): string {
    return ICONS[this.toast().tone];
  }
}
