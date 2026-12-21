import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ChatComposer } from '../../components/chat-composer/chat-composer';
import { ChatHeader } from '../../components/chat-header/chat-header';
import { ChatMessageList } from '../../components/chat-message-list/chat-message-list';
import { ChatWelcome } from '../../components/chat-welcome/chat-welcome';
import { ChatStore } from '../../store/chat.store';

/** Container: connects the chat store to presentational components. */
@Component({
  selector: 'app-chat-page',
  imports: [ChatHeader, ChatWelcome, ChatMessageList, ChatComposer],
  templateUrl: './chat-page.html',
  styleUrl: './chat-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatPage {
  protected readonly store = inject(ChatStore);
}
