/**
 * Chat domain types.
 *
 * Messages are a discriminated union on `role` (and, for the assistant, on
 * `status`), so states such as "a user message that is streaming" or
 * "an error without a reason" cannot be represented.
 *
 * Timestamps are epoch milliseconds rather than `Date` objects so that state
 * stays serialisable (for caching, persistence and devtools).
 */

export type MessageRole = 'user' | 'assistant';

interface MessageBase {
  readonly id: string;
  readonly content: string;
  readonly createdAt: number;
}

export interface UserMessage extends MessageBase {
  readonly role: 'user';
}

interface AssistantMessageBase extends MessageBase {
  readonly role: 'assistant';
}

/** Tokens are still arriving. */
export interface StreamingAssistantMessage extends AssistantMessageBase {
  readonly status: 'streaming';
}

/** The response finished normally. */
export interface CompleteAssistantMessage extends AssistantMessageBase {
  readonly status: 'complete';
}

/** The user stopped generation; `content` holds the partial response. */
export interface CancelledAssistantMessage extends AssistantMessageBase {
  readonly status: 'cancelled';
}

/** Generation failed; `content` holds whatever arrived before the failure. */
export interface FailedAssistantMessage extends AssistantMessageBase {
  readonly status: 'error';
  readonly error: string;
}

export type AssistantMessage =
  | StreamingAssistantMessage
  | CompleteAssistantMessage
  | CancelledAssistantMessage
  | FailedAssistantMessage;

export type AssistantMessageStatus = AssistantMessage['status'];

export type ChatMessage = UserMessage | AssistantMessage;

export interface Conversation {
  readonly id: string;
  readonly title: string;
  readonly messages: readonly ChatMessage[];
  readonly createdAt: number;
  readonly updatedAt: number;
}

/** What the client sends to the (mock) completion endpoint. */
export interface ChatRequest {
  readonly conversationId: string;
  /**
   * Client-generated ID for the assistant reply. The server echoes it in every
   * chunk, so a stream can be matched to the message it fills.
   */
  readonly responseId: string;
  readonly prompt: string;
  /** IDs of the skills enabled for this request. */
  readonly skillIds: readonly string[];
}

/**
 * One event from a streaming response, modelled on server-sent events from
 * LLM APIs. Failures travel on the Observable error channel, not as chunks.
 */
export type StreamChunk = StreamDelta | StreamDone;

/** A fragment of response text. `index` is its 0-based position in the stream. */
export interface StreamDelta {
  readonly type: 'delta';
  readonly messageId: string;
  readonly index: number;
  readonly text: string;
}

/** The final event of a stream. */
export interface StreamDone {
  readonly type: 'done';
  readonly messageId: string;
  readonly finishReason: 'stop' | 'length';
}

export function isAssistantMessage(message: ChatMessage): message is AssistantMessage {
  return message.role === 'assistant';
}

export function isStreaming(message: ChatMessage): message is StreamingAssistantMessage {
  return message.role === 'assistant' && message.status === 'streaming';
}
