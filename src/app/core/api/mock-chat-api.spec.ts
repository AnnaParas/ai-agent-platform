import type { ChatRequest, StreamChunk } from '../models/chat.models';
import {
  FIRST_TOKEN_DELAY_MS,
  MockChatApi,
  TOKEN_INTERVAL_MS,
  composeReply,
  tokenize,
} from './mock-chat-api';

function request(prompt: string): ChatRequest {
  return { conversationId: 'c1', responseId: 'r1', prompt, skillIds: [] };
}

describe('MockChatApi', () => {
  let api: MockChatApi;

  beforeEach(() => {
    jest.useFakeTimers();
    api = new MockChatApi();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('tokenizes text into words with their trailing whitespace', () => {
    expect(tokenize('Hello  big\nworld')).toEqual(['Hello  ', 'big\n', 'world']);
  });

  it('chooses a reply that matches the prompt', () => {
    expect(composeReply('Generate a REPORT')).toContain('draft that report');
    expect(composeReply('Something else')).toContain('simulated response');
  });

  it('streams the reply token by token, then completes with done', () => {
    const chunks: StreamChunk[] = [];
    let completed = false;
    api.stream(request('Hello')).subscribe({
      next: (chunk) => chunks.push(chunk),
      complete: () => (completed = true),
    });

    jest.advanceTimersByTime(FIRST_TOKEN_DELAY_MS - 1);
    expect(chunks).toHaveLength(0);

    jest.advanceTimersByTime(1);
    expect(chunks).toEqual([{ type: 'delta', messageId: 'r1', index: 0, text: 'Thanks ' }]);

    jest.advanceTimersByTime(TOKEN_INTERVAL_MS * 200);
    const deltas = chunks.filter((chunk) => chunk.type === 'delta');
    expect(deltas.map((chunk) => chunk.text).join('')).toBe(composeReply('Hello'));
    expect(chunks.at(-1)).toEqual({ type: 'done', messageId: 'r1', finishReason: 'stop' });
    expect(completed).toBe(true);
  });

  it('fails part-way through when asked to simulate an error', () => {
    const chunks: StreamChunk[] = [];
    let error: unknown;
    api.stream(request('/error please')).subscribe({
      next: (chunk) => chunks.push(chunk),
      error: (err: unknown) => (error = err),
    });

    jest.advanceTimersByTime(FIRST_TOKEN_DELAY_MS + TOKEN_INTERVAL_MS * 200);

    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks.every((chunk) => chunk.type === 'delta')).toBe(true);
    expect(error).toBeInstanceOf(Error);
  });

  it('stops emitting when unsubscribed', () => {
    const chunks: StreamChunk[] = [];
    const subscription = api.stream(request('Hello')).subscribe((chunk) => chunks.push(chunk));

    jest.advanceTimersByTime(FIRST_TOKEN_DELAY_MS + TOKEN_INTERVAL_MS * 2);
    subscription.unsubscribe();
    const countAtStop = chunks.length;
    jest.advanceTimersByTime(TOKEN_INTERVAL_MS * 200);

    expect(chunks).toHaveLength(countAtStop);
  });
});
