import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import type { Conversation } from '../../core/models/chat.models';

export type ConversationLink = Pick<Conversation, 'id' | 'title'>;

/**
 * Persistent workspace navigation. Presentational: it renders links and emits
 * intents; the shell and stores decide what happens.
 */
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar {
  readonly conversations = input<readonly ConversationLink[]>([]);
  readonly activeConversationId = input<string | null>(null);

  readonly newConversation = output();
  readonly conversationSelected = output<string>();
  readonly navigated = output();
}
