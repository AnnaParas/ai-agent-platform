import { Injectable } from '@angular/core';
import { concat, map, of, take, throwError, timer } from 'rxjs';
import type { Observable } from 'rxjs';

import type { ChatRequest, StreamChunk, StreamDelta } from '../models/chat.models';
import { ChatApi } from './chat-api';

/** Delay before the first token, so the "typing" state is visible. */
export const FIRST_TOKEN_DELAY_MS = 600;
/** Delay between tokens. */
export const TOKEN_INTERVAL_MS = 35;
/** Prompts starting with this command make the mock fail mid-stream. */
export const SIMULATE_ERROR_COMMAND = '/error';

interface CannedReply {
  readonly keywords: readonly string[];
  readonly text: string;
}

const CANNED_REPLIES: readonly CannedReply[] = [
  {
    keywords: ['analy', 'data', 'trend'],
    text:
      'Here is a first pass at the analysis.\n\n' +
      '• Revenue grew 6.2% quarter on quarter, driven mainly by the EMEA region.\n' +
      '• Operating costs rose faster than revenue in two business units.\n' +
      '• One outlier stands out: a one-off licensing charge in August.\n\n' +
      'Would you like me to break these drivers down by region or by product line?',
  },
  {
    keywords: ['report', 'summary', 'summar'],
    text:
      'I can draft that report. I suggest this structure:\n\n' +
      '1. Executive summary with the three key messages\n' +
      '2. Performance against targets\n' +
      '3. Risks and mitigations\n' +
      '4. Recommended next steps\n\n' +
      'Share the source data or the latest figures and I will fill in each section.',
  },
  {
    keywords: ['technical', 'debug', 'code', 'bug'],
    text:
      'Happy to help with that. To narrow it down, tell me:\n\n' +
      '• what you expected to happen and what happened instead,\n' +
      '• any error messages or logs, and\n' +
      '• what changed recently.\n\n' +
      'With that I can suggest likely causes and a step-by-step plan to fix it.',
  },
];

const DEFAULT_REPLY =
  'Thanks for the question. This is a simulated response from the mock streaming API: ' +
  'it arrives token by token, just like a real large language model would send it. ' +
  'Connect a real backend by providing another ChatApi implementation.';

/** Picks a canned reply whose keywords appear in the prompt. */
export function composeReply(prompt: string): string {
  const normalised = prompt.toLowerCase();
  return (
    CANNED_REPLIES.find((reply) => reply.keywords.some((keyword) => normalised.includes(keyword)))
      ?.text ?? DEFAULT_REPLY
  );
}

/** Splits text into word tokens, keeping the whitespace that follows each word. */
export function tokenize(text: string): string[] {
  return text.match(/\S+\s*/g) ?? [];
}

/**
 * Simulates a streaming LLM endpoint with RxJS: one `delta` per token on a
 * timer, then a single `done`. Unsubscribing cancels the remaining timers.
 */
@Injectable()
export class MockChatApi extends ChatApi {
  stream(request: ChatRequest): Observable<StreamChunk> {
    const simulateError = request.prompt.trim().startsWith(SIMULATE_ERROR_COMMAND);
    const tokens = tokenize(composeReply(request.prompt));
    const tokenCount = simulateError ? Math.ceil(tokens.length / 3) : tokens.length;

    const deltas$: Observable<StreamDelta> = timer(FIRST_TOKEN_DELAY_MS, TOKEN_INTERVAL_MS).pipe(
      take(tokenCount),
      map((index) => ({
        type: 'delta',
        messageId: request.responseId,
        index,
        text: tokens[index] ?? '',
      })),
    );

    const ending$: Observable<StreamChunk> = simulateError
      ? throwError(() => new Error('Simulated upstream failure'))
      : of({ type: 'done', messageId: request.responseId, finishReason: 'stop' });

    return concat(deltas$, ending$);
  }
}
