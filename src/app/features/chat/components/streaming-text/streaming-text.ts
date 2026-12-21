import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ChatStore } from '../../store/chat.store';

/**
 * Renders the reply that is currently streaming.
 *
 * This is the only view that reads `streamingText`, so with OnPush and
 * signals each token refreshes this small view and nothing else: the
 * message list and the other bubbles are not re-checked.
 */
@Component({
  selector: 'app-streaming-text',
  templateUrl: './streaming-text.html',
  styleUrl: './streaming-text.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StreamingText {
  protected readonly store = inject(ChatStore);
}
