import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';

import type { ChatMessage } from '../../../../core/models/chat.models';
import { StreamingText } from '../streaming-text/streaming-text';

const COPIED_FEEDBACK_MS = 2000;

@Component({
  selector: 'app-chat-message',
  imports: [DatePipe, StreamingText],
  templateUrl: './chat-message.html',
  styleUrl: './chat-message.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatMessageView {
  readonly message = input.required<ChatMessage>();

  protected readonly copied = signal(false);

  private copiedTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.copiedTimer));
  }

  protected async copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return; // Clipboard unavailable (permissions or insecure context).
    }
    this.copied.set(true);
    clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => this.copied.set(false), COPIED_FEEDBACK_MS);
  }
}
