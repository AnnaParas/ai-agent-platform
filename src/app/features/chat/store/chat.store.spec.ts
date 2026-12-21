import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ChatApi } from '../../../core/api/chat-api';
import { SkillsApi } from '../../../core/api/skills-api';
import type { AssistantMessage } from '../../../core/models/chat.models';
import { isAssistantMessage } from '../../../core/models/chat.models';
import { signInAs } from '../../../../testing/auth';
import { AuthStore } from '../../../core/auth/auth.store';
import { FakeChatApi } from '../../../../testing/fake-chat-api';
import { FakeSkillsApi } from '../../../../testing/fake-skills-api';
import { makeSkill } from '../../../../testing/skill-fixtures';
import { ChatStore, STREAM_ERROR_MESSAGE, STREAM_INTERRUPTED_MESSAGE } from './chat.store';

describe('ChatStore', () => {
  let store: InstanceType<typeof ChatStore>;
  let api: FakeChatApi;

  beforeEach(() => {
    api = new FakeChatApi();
    TestBed.configureTestingModule({
      providers: [
        { provide: ChatApi, useValue: api },
        {
          provide: SkillsApi,
          useValue: new FakeSkillsApi([
            makeSkill({ id: 'skill-on', enabled: true }),
            makeSkill({ id: 'skill-off', enabled: false }),
          ]),
        },
      ],
    });
    signInAs();
    store = TestBed.inject(ChatStore);
  });

  function lastAssistantMessage(): AssistantMessage {
    const message = store.messages().at(-1);
    if (!message || !isAssistantMessage(message)) {
      throw new Error('Expected the last message to be from the assistant');
    }
    return message;
  }

  it('starts with no conversation and nothing streaming', () => {
    expect(store.activeConversation()).toBeNull();
    expect(store.messages()).toEqual([]);
    expect(store.isStreaming()).toBe(false);
    expect(store.recentConversations()).toEqual([]);
  });

  describe('sendPrompt', () => {
    it('creates a conversation with the prompt and an empty streaming reply', () => {
      store.sendPrompt('  Summarise Q3 risks  ');

      const [user, reply] = store.messages();
      expect(user).toMatchObject({ role: 'user', content: 'Summarise Q3 risks' });
      expect(reply).toMatchObject({ role: 'assistant', status: 'streaming', content: '' });
      expect(store.isStreaming()).toBe(true);
      expect(store.recentConversations().map((c) => c.title)).toEqual(['Summarise Q3 risks']);
      expect(api.lastRequest).toMatchObject({
        conversationId: store.activeConversationId(),
        responseId: reply?.id,
        prompt: 'Summarise Q3 risks',
      });
    });

    it('forgets conversations and stops the reply on sign-out', () => {
      store.sendPrompt('Confidential question');
      expect(api.isSubscribed).toBe(true);

      TestBed.inject(AuthStore).signOut();
      TestBed.tick();

      expect(store.recentConversations()).toEqual([]);
      expect(store.isStreaming()).toBe(false);
      expect(api.isSubscribed).toBe(false);
    });

    it('sends the ids of the enabled skills with the prompt', () => {
      store.sendPrompt('Hello');

      expect(api.lastRequest.skillIds).toEqual(['skill-on']);
    });

    it('truncates long prompts in the conversation title', () => {
      store.sendPrompt('A'.repeat(100));

      const title = store.activeConversation()?.title ?? '';
      expect(title).toHaveLength(48);
      expect(title.endsWith('…')).toBe(true);
    });

    it('ignores blank prompts', () => {
      store.sendPrompt('   ');

      expect(api.requests).toHaveLength(0);
      expect(store.activeConversation()).toBeNull();
    });

    it('ignores prompts while a reply is streaming', () => {
      store.sendPrompt('First');
      store.sendPrompt('Second');

      expect(api.requests).toHaveLength(1);
      expect(store.messages()).toHaveLength(2);
    });

    it('adds later prompts to the same conversation', () => {
      store.sendPrompt('First');
      api.done();
      store.sendPrompt('Second');

      expect(store.recentConversations()).toHaveLength(1);
      expect(store.messages()).toHaveLength(4);
    });
  });

  describe('streaming', () => {
    it('collects tokens in streamingText without touching the message list', () => {
      store.sendPrompt('Hello');
      const messagesBefore = store.messages();

      api.delta('Hi ');
      api.delta('there');

      expect(store.streamingText()).toBe('Hi there');
      // Same array reference: per-token updates do not re-render the list.
      expect(store.messages()).toBe(messagesBefore);
    });

    it('writes the full text into the reply when the stream is done', () => {
      store.sendPrompt('Hello');
      api.delta('Hi ');
      api.delta('there');
      api.done();

      expect(lastAssistantMessage()).toMatchObject({ status: 'complete', content: 'Hi there' });
      expect(store.isStreaming()).toBe(false);
      expect(store.streamingText()).toBe('');
      expect(store.lastFinishedReply()).toEqual({
        conversationId: store.activeConversationId(),
        messageId: lastAssistantMessage().id,
      });
    });

    it('ignores chunks addressed to another message', () => {
      store.sendPrompt('Hello');
      api.delta('stale', 'some-other-message');

      expect(store.streamingText()).toBe('');
    });

    it('marks the reply as failed and keeps partial text when the stream errors', () => {
      store.sendPrompt('Hello');
      api.delta('Partial');
      api.fail();

      expect(lastAssistantMessage()).toEqual(
        expect.objectContaining({
          status: 'error',
          error: STREAM_ERROR_MESSAGE,
          content: 'Partial',
        }),
      );
      expect(store.isStreaming()).toBe(false);
    });

    it('treats a stream that ends without a done event as interrupted', () => {
      store.sendPrompt('Hello');
      api.delta('Partial');
      api.endWithoutDone();

      expect(lastAssistantMessage()).toMatchObject({
        status: 'error',
        error: STREAM_INTERRUPTED_MESSAGE,
      });
    });

    it('accepts a new prompt after a failed reply', () => {
      store.sendPrompt('Hello');
      api.fail();
      store.sendPrompt('Try again');

      expect(api.requests).toHaveLength(2);
      expect(store.isStreaming()).toBe(true);
    });
  });

  describe('stopGeneration', () => {
    it('keeps the partial text, marks the reply cancelled and unsubscribes', () => {
      store.sendPrompt('Hello');
      api.delta('Partial');

      store.stopGeneration();

      expect(lastAssistantMessage()).toMatchObject({ status: 'cancelled', content: 'Partial' });
      expect(store.isStreaming()).toBe(false);
      expect(api.isSubscribed).toBe(false);
    });

    it('does nothing when no reply is streaming', () => {
      store.stopGeneration();

      expect(store.messages()).toEqual([]);
    });
  });

  describe('conversations', () => {
    it('starts a new empty conversation and can reopen the previous one', () => {
      store.sendPrompt('First');
      api.done();
      const firstId = store.activeConversationId();

      store.startNewConversation();
      expect(store.messages()).toEqual([]);

      store.openConversation(firstId ?? '');
      expect(store.messages()).toHaveLength(2);
    });

    it('lists the most recently updated conversation first', () => {
      jest.useFakeTimers();
      try {
        jest.setSystemTime(1_000);
        store.sendPrompt('Older');
        api.done();

        jest.setSystemTime(2_000);
        store.startNewConversation();
        store.sendPrompt('Newer');
        api.done();

        expect(store.recentConversations().map((c) => c.title)).toEqual(['Newer', 'Older']);
      } finally {
        jest.useRealTimers();
      }
    });

    it('ignores unknown conversation ids', () => {
      store.openConversation('missing');

      expect(store.activeConversationId()).toBeNull();
    });

    it('keeps streaming into the original conversation after switching away', () => {
      store.sendPrompt('First');
      const firstId = store.activeConversationId();

      store.startNewConversation();
      api.delta('Still arriving');
      api.done();

      store.openConversation(firstId ?? '');
      expect(lastAssistantMessage()).toMatchObject({
        status: 'complete',
        content: 'Still arriving',
      });
    });
  });

  it('keeps streaming after the component that sent the prompt is destroyed', () => {
    // Regression: the stream used to be subscribed in the chat page, so leaving
    // the page mid-reply left isStreaming stuck at true.
    @Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
    class SenderComponent {
      readonly store = inject(ChatStore);
    }

    const fixture = TestBed.createComponent(SenderComponent);
    fixture.componentInstance.store.sendPrompt('Hello');
    fixture.destroy();

    api.delta('Done in the background');
    api.done();

    expect(store.isStreaming()).toBe(false);
    expect(lastAssistantMessage()).toMatchObject({
      status: 'complete',
      content: 'Done in the background',
    });
  });
});
