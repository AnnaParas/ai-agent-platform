import {
  DestroyRef,
  Directive,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';

/** How close to the bottom (px) still counts as "at the bottom". */
export const PIN_THRESHOLD_PX = 32;

/**
 * Keeps a scroll container pinned to the bottom while its content grows,
 * and releases the pin as soon as the user scrolls up to read.
 *
 * Content growth is detected with a ResizeObserver on the container's first
 * child instead of reacting to every token: the callback runs once per frame
 * at most, after layout, so reading scrollHeight there forces no extra
 * layout and streaming causes no layout thrashing.
 *
 * Pass a key (e.g. the conversation id): when it changes, the view re-pins.
 */
@Directive({
  selector: '[appAutoScroll]',
  exportAs: 'autoScroll',
  host: {
    '(scroll)': 'onScroll()',
    // Stop the browser's scroll anchoring from fighting the pin.
    '[style.overflow-anchor]': '"none"',
  },
})
export class AutoScroll {
  readonly resetKey = input<unknown>(undefined, { alias: 'appAutoScroll' });

  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly isPinned = signal(true);
  private lastScrollTop = 0;

  /** Whether the view follows new content. */
  readonly pinned = this.isPinned.asReadonly();

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const content = this.host.firstElementChild;
      if (!content) {
        return;
      }
      const observer = new ResizeObserver(() => {
        if (this.isPinned()) {
          this.scrollToBottom();
        }
      });
      observer.observe(content);
      destroyRef.onDestroy(() => observer.disconnect());
    });

    effect(() => {
      this.resetKey();
      untracked(() => this.scrollToBottom());
    });
  }

  /** Scrolls to the newest content and resumes following it. */
  scrollToBottom(behavior: ScrollBehavior = 'auto'): void {
    this.isPinned.set(true);
    this.host.scrollTo({ top: this.host.scrollHeight, behavior });
  }

  protected onScroll(): void {
    const { scrollTop, scrollHeight, clientHeight } = this.host;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;

    if (distanceFromBottom <= PIN_THRESHOLD_PX) {
      this.isPinned.set(true);
    } else if (scrollTop < this.lastScrollTop) {
      // The user scrolled up: stop following new content.
      this.isPinned.set(false);
    }

    this.lastScrollTop = scrollTop;
  }
}
