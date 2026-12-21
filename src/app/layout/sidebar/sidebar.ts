import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import type { User } from '../../core/auth/auth.models';
import { initialsOf } from '../../core/auth/auth.models';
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
  readonly user = input.required<User>();
  /** Shows the Agent Skills link; the route is guarded either way. */
  readonly canManageSkills = input(false);

  readonly newConversation = output();
  readonly conversationSelected = output<string>();
  readonly navigated = output();
  readonly signOut = output();

  protected readonly initialsOf = initialsOf;
}
