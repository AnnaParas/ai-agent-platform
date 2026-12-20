import type { ChatMessage, StreamChunk } from './chat.models';
import { isAssistantMessage, isStreaming } from './chat.models';

const base = { id: 'm1', content: 'Hello', createdAt: 0 } as const;

describe('chat models', () => {
  describe('compile-time guarantees', () => {
    it('rejects impossible message states', () => {
      const invalid: ChatMessage[] = [
        // @ts-expect-error a user message has no status
        { ...base, role: 'user', status: 'streaming' },
        // @ts-expect-error a failed response must say why
        { ...base, role: 'assistant', status: 'error' },
        // @ts-expect-error only failed responses carry an error
        { ...base, role: 'assistant', status: 'complete', error: 'Timeout' },
        // @ts-expect-error unknown status
        { ...base, role: 'assistant', status: 'thinking' },
      ];

      expect(invalid).toHaveLength(4);
    });

    it('requires the fields of each stream chunk type', () => {
      const invalid: StreamChunk[] = [
        // @ts-expect-error a delta needs its text
        { type: 'delta', messageId: 'm1', index: 0 },
        // @ts-expect-error a done event needs a finish reason
        { type: 'done', messageId: 'm1' },
      ];

      expect(invalid).toHaveLength(2);
    });
  });

  describe('type guards', () => {
    const user: ChatMessage = { ...base, role: 'user' };
    const streaming: ChatMessage = { ...base, role: 'assistant', status: 'streaming' };
    const failed: ChatMessage = { ...base, role: 'assistant', status: 'error', error: 'Timeout' };

    it('isAssistantMessage identifies assistant messages', () => {
      expect(isAssistantMessage(user)).toBe(false);
      expect(isAssistantMessage(streaming)).toBe(true);
      expect(isAssistantMessage(failed)).toBe(true);
    });

    it('isStreaming is true only while a response is streaming', () => {
      expect(isStreaming(user)).toBe(false);
      expect(isStreaming(streaming)).toBe(true);
      expect(isStreaming(failed)).toBe(false);
    });
  });
});
