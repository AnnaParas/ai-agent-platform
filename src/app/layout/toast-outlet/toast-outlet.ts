import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { ToastStore } from '../../core/notifications/toast.store';
import { ToastItem } from './toast-item';

/**
 * Renders the toast stack.
 *
 * Two live regions exist from the first render (regions added later are not
 * announced reliably): errors go in an assertive one so they interrupt,
 * everything else in a polite one. Focus is never moved to a toast, so
 * typing is not interrupted; the action is the next tab stop in the region.
 */
@Component({
  selector: 'app-toast-outlet',
  imports: [ToastItem],
  templateUrl: './toast-outlet.html',
  styleUrl: './toast-outlet.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'region',
    'aria-label': 'Notifications',
    '(mouseenter)': 'store.pause()',
    '(mouseleave)': 'store.resume()',
    '(focusin)': 'store.pause()',
    '(focusout)': 'onFocusOut($event)',
  },
})
export class ToastOutlet {
  protected readonly store = inject(ToastStore);

  protected readonly errors = computed(() =>
    this.store.toasts().filter((toast) => toast.tone === 'error'),
  );
  protected readonly notices = computed(() =>
    this.store.toasts().filter((toast) => toast.tone !== 'error'),
  );

  protected onFocusOut(event: FocusEvent): void {
    const host = event.currentTarget as HTMLElement;
    if (!host.contains(event.relatedTarget as Node | null)) {
      this.store.resume();
    }
  }
}
