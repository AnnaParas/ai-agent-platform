import { TestBed } from '@angular/core/testing';

import type { ChatMessage } from '../../../../core/models/chat.models';
import { ChatApi } from '../../../../core/api/chat-api';
import { SkillsApi } from '../../../../core/api/skills-api';
import { FakeChatApi } from '../../../../../testing/fake-chat-api';
import { FakeSkillsApi } from '../../../../../testing/fake-skills-api';
import { ChatMessageView } from './chat-message';

async function render(message: ChatMessage): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      { provide: ChatApi, useClass: FakeChatApi },
      { provide: SkillsApi, useValue: new FakeSkillsApi([]) },
    ],
  });
  const fixture = TestBed.createComponent(ChatMessageView);
  fixture.componentRef.setInput('message', message);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

const base = { id: 'm1', createdAt: Date.UTC(2026, 0, 1, 9, 42) } as const;

describe('ChatMessageView', () => {
  it('renders a user message without response actions', async () => {
    const element = await render({ ...base, role: 'user', content: 'Hello' });

    expect(element.querySelector('.bubble--user')?.textContent).toContain('Hello');
    expect(element.querySelector('button')).toBeNull();
  });

  it('shows the typing indicator while a reply has no text yet', async () => {
    const element = await render({ ...base, role: 'assistant', status: 'streaming', content: '' });

    expect(element.textContent).toContain('The assistant is typing');
    expect(element.querySelector('time')).toBeNull();
  });

  it('offers a copy button on a finished reply', async () => {
    const element = await render({
      ...base,
      role: 'assistant',
      status: 'complete',
      content: 'Done',
    });

    expect(element.querySelector('button')?.getAttribute('aria-label')).toBe('Copy response');
    expect(element.querySelector('time')).not.toBeNull();
  });

  it('explains a failed reply', async () => {
    const element = await render({
      ...base,
      role: 'assistant',
      status: 'error',
      content: 'Partial',
      error: 'The assistant could not finish this response.',
    });

    expect(element.querySelector('.notice--error')?.textContent).toContain(
      'could not finish this response',
    );
    expect(element.textContent).toContain('Partial');
  });

  it('notes that the user stopped a reply', async () => {
    const element = await render({
      ...base,
      role: 'assistant',
      status: 'cancelled',
      content: 'Par',
    });

    expect(element.querySelector('.notice')?.textContent).toContain('You stopped this response.');
  });
});
