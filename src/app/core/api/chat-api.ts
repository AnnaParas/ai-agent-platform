import type { Observable } from 'rxjs';

import type { ChatRequest, StreamChunk } from '../models/chat.models';

/**
 * Port for the LLM completion backend.
 *
 * The store depends on this abstraction only. The mock implementation is
 * provided in app.config.ts; a real HTTP/SSE client can replace it without
 * touching the store or the UI.
 */
export abstract class ChatApi {
  /**
   * Streams a reply as `delta` chunks followed by exactly one `done` chunk.
   * Errors are emitted on the Observable error channel. Unsubscribing
   * cancels the request.
   */
  abstract stream(request: ChatRequest): Observable<StreamChunk>;
}
