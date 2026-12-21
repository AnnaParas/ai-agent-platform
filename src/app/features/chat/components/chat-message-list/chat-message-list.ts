import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { ChatMessage } from '../../../../core/models/chat.models';
import { ChatMessageView } from '../chat-message/chat-message';

@Component({
  selector: 'app-chat-message-list',
  imports: [ChatMessageView],
  templateUrl: './chat-message-list.html',
  styleUrl: './chat-message-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatMessageList {
  readonly messages = input.required<readonly ChatMessage[]>();
}
