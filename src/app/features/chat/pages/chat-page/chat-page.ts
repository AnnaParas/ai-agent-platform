import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ChatAnnouncer } from '../../components/chat-announcer/chat-announcer';
import { ChatComposer } from '../../components/chat-composer/chat-composer';
import { ChatHeader } from '../../components/chat-header/chat-header';
import { ChatMessageList } from '../../components/chat-message-list/chat-message-list';
import { ChatWelcome } from '../../components/chat-welcome/chat-welcome';
import { AutoScroll } from '../../directives/auto-scroll';
import { ChatStore } from '../../store/chat.store';
import { AuthStore } from '../../../../core/auth/auth.store';

/** Container: connects the chat store to presentational components. */
@Component({
  selector: 'app-chat-page',
  imports: [ChatAnnouncer, ChatHeader, ChatWelcome, ChatMessageList, ChatComposer, AutoScroll],
  templateUrl: './chat-page.html',
  styleUrl: './chat-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatPage {
  protected readonly store = inject(ChatStore);
  protected readonly auth = inject(AuthStore);

  protected send(prompt: string, autoScroll: AutoScroll): void {
    this.store.sendPrompt(prompt);
    // Sending is an explicit request to see the reply, even if scrolled up.
    autoScroll.scrollToBottom();
  }

  protected jumpToLatest(autoScroll: AutoScroll): void {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    autoScroll.scrollToBottom(reduceMotion ? 'auto' : 'smooth');
    // The button disappears once pinned; keep focus somewhere useful.
    // preventScroll matters: a plain focus() cancels the smooth scroll.
    document.getElementById('chat-prompt')?.focus({ preventScroll: true });
  }
}
