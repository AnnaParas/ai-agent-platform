import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';

import type { AssistantMessage } from '../../../../core/models/chat.models';
import { isAssistantMessage } from '../../../../core/models/chat.models';
import { ChatStore } from '../../store/chat.store';

/**
 * Lets screen readers know when a reply starts and how it ended.
 *
 * Streaming tokens are deliberately not announced (that would read every
 * word as it arrives); the message list is not a live region. Instead this
 * single polite live region, present from the first render, announces two
 * moments: "responding" and the finished reply.
 */
export const ANNOUNCE_DELAY_MS = 100;

export function describeReply(reply: AssistantMessage): string {
  switch (reply.status) {
    case 'complete':
      return `The assistant replied: ${reply.content}`;
    case 'cancelled':
      return 'Response stopped.';
    case 'error':
      return reply.error;
    case 'streaming':
      return 'The assistant is responding.';
  }
}

@Component({
  selector: 'app-chat-announcer',
  template: `<div class="visually-hidden" aria-live="polite" aria-atomic="true">
    {{ announcement() }}
  </div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatAnnouncer {
  private readonly store = inject(ChatStore);
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected readonly announcement = signal('');

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));

    // Effects run in creation order, so if a reply starts and finishes
    // within one tick the final outcome is announced last and wins.
    effect(() => {
      if (this.store.isStreaming()) {
        untracked(() => this.announce('The assistant is responding.'));
      }
    });

    // Replies that finished before this view existed (e.g. while the user was
    // on another page) are not read out on arrival.
    const finishedBeforeMount = this.store.lastFinishedReply();

    effect(() => {
      const finished = this.store.lastFinishedReply();
      if (!finished || finished === finishedBeforeMount) {
        return;
      }
      untracked(() => {
        const reply = this.store
          .conversationEntityMap()
          [finished.conversationId]?.messages.find((message) => message.id === finished.messageId);
        if (reply && isAssistantMessage(reply)) {
          this.announce(describeReply(reply));
        }
      });
    });
  }

  /** Clears, then sets the text, so repeating the same message is announced again. */
  private announce(text: string): void {
    this.announcement.set('');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.announcement.set(text), ANNOUNCE_DELAY_MS);
  }
}
