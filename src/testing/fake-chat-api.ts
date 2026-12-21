import { Subject } from 'rxjs';
import type { Observable } from 'rxjs';

import { ChatApi } from '../app/core/api/chat-api';
import type { ChatRequest, StreamChunk } from '../app/core/models/chat.models';

/** Controllable stand-in for the streaming backend. */
export class FakeChatApi extends ChatApi {
  readonly requests: ChatRequest[] = [];
  private current = new Subject<StreamChunk>();
  private index = 0;

  stream(request: ChatRequest): Observable<StreamChunk> {
    this.requests.push(request);
    this.current = new Subject<StreamChunk>();
    this.index = 0;
    return this.current;
  }

  get lastRequest(): ChatRequest {
    const request = this.requests.at(-1);
    if (!request) {
      throw new Error('No request was sent');
    }
    return request;
  }

  get isSubscribed(): boolean {
    return this.current.observed;
  }

  delta(text: string, messageId = this.lastRequest.responseId): void {
    this.current.next({ type: 'delta', messageId, index: this.index++, text });
  }

  done(): void {
    this.current.next({
      type: 'done',
      messageId: this.lastRequest.responseId,
      finishReason: 'stop',
    });
    this.current.complete();
  }

  fail(): void {
    this.current.error(new Error('503 Service Unavailable'));
  }

  endWithoutDone(): void {
    this.current.complete();
  }
}
