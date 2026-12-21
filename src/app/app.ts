import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

import { SIGN_IN_PATH } from './core/auth/auth.guards';
import { AuthStore } from './core/auth/auth.store';
import { ChatStore } from './features/chat/store/chat.store';
import { Sidebar } from './layout/sidebar/sidebar';
import { ToastOutlet } from './layout/toast-outlet/toast-outlet';

/** Matches the breakpoint in app.scss where the sidebar becomes a drawer. */
const DRAWER_MEDIA_QUERY = '(max-width: 899px)';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Sidebar, ToastOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'closeMenu()',
  },
})
export class App {
  protected readonly auth = inject(AuthStore);
  protected readonly chatStore = inject(ChatStore);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  private readonly menuButton = viewChild.required<ElementRef<HTMLButtonElement>>('menuButton');
  private readonly sidebar = viewChild.required(Sidebar, {
    read: ElementRef<HTMLElement>,
  });
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  /** Whether the navigation drawer is open (small screens only). */
  protected readonly menuOpen = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.closeMenu({ restoreFocus: false }));

    // Close the drawer if the viewport grows past the breakpoint, so the
    // content is never left inert on desktop.
    const drawerQuery = window.matchMedia(DRAWER_MEDIA_QUERY);
    const onBreakpointChange = (event: MediaQueryListEvent): void => {
      if (!event.matches) {
        this.closeMenu({ restoreFocus: false });
      }
    };
    drawerQuery.addEventListener('change', onBreakpointChange);
    inject(DestroyRef).onDestroy(() =>
      drawerQuery.removeEventListener('change', onBreakpointChange),
    );
  }

  protected openMenu(): void {
    this.menuOpen.set(true);

    // Move focus into the drawer once it is visible.
    afterNextRender(
      () => {
        const sidebar: HTMLElement = this.sidebar().nativeElement;
        sidebar.querySelector<HTMLElement>('a[href], button:not([disabled])')?.focus();
      },
      { injector: this.injector },
    );
  }

  protected closeMenu({ restoreFocus = true }: { restoreFocus?: boolean } = {}): void {
    if (!this.menuOpen()) {
      return;
    }

    this.menuOpen.set(false);

    if (restoreFocus) {
      // The button sits inside the inert content until the next render.
      afterNextRender(() => this.menuButton().nativeElement.focus(), {
        injector: this.injector,
      });
    }
  }

  protected startNewConversation(): void {
    this.chatStore.startNewConversation();
    void this.showChat();
  }

  protected openConversation(conversationId: string): void {
    this.chatStore.openConversation(conversationId);
    void this.showChat();
  }

  /**
   * Signs out and goes to the sign-in page. A skill form with unsaved
   * changes cannot be open here: it is a modal dialog, so the sidebar is
   * inert while it shows.
   */
  protected signOut(): void {
    this.closeMenu({ restoreFocus: false });
    this.auth.signOut();
    void this.router.navigateByUrl(SIGN_IN_PATH, { replaceUrl: true });
  }

  private async showChat(): Promise<void> {
    this.closeMenu({ restoreFocus: false });
    // The chat page is lazy-loaded, so wait for the navigation before focusing
    // the prompt; keyboard users can then type straight away.
    await this.router.navigateByUrl('/');
    afterNextRender(() => document.getElementById('chat-prompt')?.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }

  /**
   * In-page skip link. A plain href="#main-content" would resolve against
   * <base href="/"> and navigate away from nested routes, so focus is moved
   * manually instead.
   */
  protected skipToMain(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }
}
