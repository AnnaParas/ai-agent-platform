import { computed, effect, inject, untracked } from '@angular/core';
import {
  patchState,
  signalStore,
  type,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import {
  addEntity,
  entityConfig,
  removeAllEntities,
  updateEntity,
  withEntities,
} from '@ngrx/signals/entities';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, Subject, catchError, exhaustMap, filter, map, pipe, takeUntil, tap } from 'rxjs';

import { ChatApi } from '../../../core/api/chat-api';
import { AuthStore } from '../../../core/auth/auth.store';
import { SkillsStore } from '../../skills/store/skills.store';
import type {
  ChatMessage,
  ChatRequest,
  Conversation,
  StreamChunk,
  StreamingAssistantMessage,
  UserMessage,
} from '../../../core/models/chat.models';

const conversationConfig = entityConfig({
  entity: type<Conversation>(),
  collection: 'conversation',
});

/** Identifies the assistant message that is currently being streamed. */
interface ActiveStream {
  readonly conversationId: string;
  readonly messageId: string;
}

interface ChatState {
  activeConversationId: string | null;
  activeStream: ActiveStream | null;
  /**
   * Text of the reply being streamed. Kept apart from the conversation's
   * messages so each token updates this one signal only; the message array
   * changes twice per reply (on send and on finish), not once per token.
   */
  streamingText: string;
  /** The reply that finished most recently, in any state (for announcements). */
  lastFinishedReply: ActiveStream | null;
}

/** How a stream ended; maps onto the final status of the assistant message. */
type StreamOutcome =
  | { readonly status: 'complete' }
  | { readonly status: 'cancelled' }
  | { readonly status: 'error'; readonly error: string };

const NO_MESSAGES: readonly ChatMessage[] = [];
const TITLE_MAX_LENGTH = 48;

export const STREAM_ERROR_MESSAGE = 'The assistant could not finish this response.';
export const STREAM_INTERRUPTED_MESSAGE = 'The response ended before it was complete.';

function toTitle(prompt: string): string {
  return prompt.length > TITLE_MAX_LENGTH
    ? `${prompt.slice(0, TITLE_MAX_LENGTH - 1).trimEnd()}…`
    : prompt;
}

export const ChatStore = signalStore(
  { providedIn: 'root' },

  withEntities(conversationConfig),

  withState<ChatState>({
    activeConversationId: null,
    activeStream: null,
    streamingText: '',
    lastFinishedReply: null,
  }),

  withComputed((store) => ({
    activeConversation: computed<Conversation | null>(() => {
      const id = store.activeConversationId();
      return id ? (store.conversationEntityMap()[id] ?? null) : null;
    }),
    isStreaming: computed(() => store.activeStream() !== null),
    recentConversations: computed(() =>
      [...store.conversationEntities()].sort((a, b) => b.updatedAt - a.updatedAt),
    ),
  })),

  withComputed((store) => ({
    messages: computed(() => store.activeConversation()?.messages ?? NO_MESSAGES),
  })),

  withMethods((store, api = inject(ChatApi), skills = inject(SkillsStore)) => {
    const cancel$ = new Subject<void>();

    /** Adds the prompt and an empty streaming reply, and returns the API request. */
    function beginExchange(prompt: string): ChatRequest {
      const now = Date.now();
      const userMessage: UserMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: prompt,
        createdAt: now,
      };
      const reply: StreamingAssistantMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        status: 'streaming',
        content: '',
        createdAt: now,
      };

      const existing = store.activeConversation();
      const conversationId = existing?.id ?? crypto.randomUUID();

      if (existing) {
        patchState(
          store,
          updateEntity(
            {
              id: existing.id,
              changes: { messages: [...existing.messages, userMessage, reply], updatedAt: now },
            },
            conversationConfig,
          ),
        );
      } else {
        const conversation: Conversation = {
          id: conversationId,
          title: toTitle(prompt),
          messages: [userMessage, reply],
          createdAt: now,
          updatedAt: now,
        };
        patchState(store, addEntity(conversation, conversationConfig));
      }

      patchState(store, {
        activeConversationId: conversationId,
        activeStream: { conversationId, messageId: reply.id },
        streamingText: '',
      });

      // The skills enabled at the moment of sending shape this reply.
      return { conversationId, responseId: reply.id, prompt, skillIds: skills.enabledSkillIds() };
    }

    /** Writes the streamed text into the reply with its final status. */
    function finishStream(outcome: StreamOutcome): void {
      const stream = store.activeStream();
      if (!stream) {
        return;
      }

      const conversation = store.conversationEntityMap()[stream.conversationId];
      const content = store.streamingText();

      if (conversation) {
        const messages = conversation.messages.map((message): ChatMessage =>
          message.id === stream.messageId
            ? {
                id: message.id,
                role: 'assistant',
                content,
                createdAt: message.createdAt,
                ...outcome,
              }
            : message,
        );

        patchState(
          store,
          updateEntity(
            { id: conversation.id, changes: { messages, updatedAt: Date.now() } },
            conversationConfig,
          ),
        );
      }

      patchState(store, { activeStream: null, streamingText: '', lastFinishedReply: stream });
    }

    function handleChunk(chunk: StreamChunk): void {
      // Ignore late chunks from a stream that was stopped or replaced.
      if (store.activeStream()?.messageId !== chunk.messageId) {
        return;
      }

      if (chunk.type === 'delta') {
        patchState(store, (state) => ({ streamingText: state.streamingText + chunk.text }));
      } else {
        finishStream({ status: 'complete' });
      }
    }

    return {
      /**
       * Sends a prompt in the active conversation (creating one if needed)
       * and streams the reply. Ignored while another reply is streaming.
       *
       * The subscription belongs to this root-level store, not to a
       * component, so leaving the chat page does not abandon the stream.
       */
      sendPrompt: rxMethod<string>(
        pipe(
          map((prompt) => prompt.trim()),
          filter((prompt) => prompt.length > 0 && !store.isStreaming()),
          map(beginExchange),
          exhaustMap((request) =>
            api.stream(request).pipe(
              takeUntil(cancel$),
              tap({
                next: handleChunk,
                complete: () => {
                  // Completed without a `done` chunk (and not stopped by the user).
                  if (store.activeStream()?.messageId === request.responseId) {
                    finishStream({ status: 'error', error: STREAM_INTERRUPTED_MESSAGE });
                  }
                },
              }),
              catchError(() => {
                finishStream({ status: 'error', error: STREAM_ERROR_MESSAGE });
                return EMPTY;
              }),
            ),
          ),
        ),
      ),

      /** Stops the current reply, keeping the text received so far. */
      stopGeneration(): void {
        if (!store.isStreaming()) {
          return;
        }
        finishStream({ status: 'cancelled' });
        cancel$.next();
      },

      /** Shows an empty conversation; it is created when the first prompt is sent. */
      startNewConversation(): void {
        patchState(store, { activeConversationId: null });
      },

      openConversation(conversationId: string): void {
        if (store.conversationEntityMap()[conversationId]) {
          patchState(store, { activeConversationId: conversationId });
        }
      },

      /** Stops any reply and forgets every conversation (on sign-out). */
      reset(): void {
        cancel$.next();
        patchState(store, removeAllEntities(conversationConfig), {
          activeConversationId: null,
          activeStream: null,
          streamingText: '',
          lastFinishedReply: null,
        });
      },
    };
  }),

  withHooks({
    onInit(store) {
      // Conversations belong to the signed-in user: drop them when that changes.
      const auth = inject(AuthStore);
      let userId = auth.user()?.id ?? null;
      effect(() => {
        const current = auth.user()?.id ?? null;
        if (current !== userId) {
          userId = current;
          untracked(() => store.reset());
        }
      });
    },
  }),
);
