import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ChatApi } from '../../../../core/api/chat-api';
import { SkillsApi } from '../../../../core/api/skills-api';
import { FakeChatApi } from '../../../../../testing/fake-chat-api';
import { FakeSkillsApi } from '../../../../../testing/fake-skills-api';
import { ChatPage } from './chat-page';

describe('ChatPage', () => {
  let fixture: ComponentFixture<ChatPage>;
  let element: HTMLElement;
  let api: FakeChatApi;

  beforeEach(async () => {
    api = new FakeChatApi();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: ChatApi, useValue: api },
        { provide: SkillsApi, useValue: new FakeSkillsApi([]) },
      ],
    });
    fixture = TestBed.createComponent(ChatPage);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  async function sendPrompt(text: string): Promise<void> {
    const textarea = element.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = text;
    textarea.dispatchEvent(new Event('input'));
    textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    await fixture.whenStable();
  }

  it('shows the empty state with suggested prompts', () => {
    expect(element.querySelector('app-chat-welcome')).not.toBeNull();
    expect(element.querySelector('app-chat-message-list')).toBeNull();
    expect(element.querySelector('.status')?.textContent?.trim()).toBe('Online');
  });

  it('streams a reply into the conversation', async () => {
    await sendPrompt('Hello agent');

    expect(element.querySelector('app-chat-welcome')).toBeNull();
    expect(element.textContent).toContain('Hello agent');
    expect(element.textContent).toContain('The assistant is typing');
    expect(element.querySelector('.status')?.textContent?.trim()).toBe('Generating…');

    api.delta('Hi ');
    api.delta('there');
    await fixture.whenStable();
    expect(element.querySelector('app-streaming-text')?.textContent?.trim()).toBe('Hi there');

    api.done();
    await fixture.whenStable();
    expect(element.querySelector('app-streaming-text')).toBeNull();
    expect(element.querySelector('.bubble--assistant')?.textContent).toContain('Hi there');
    expect(element.querySelector('.status')?.textContent?.trim()).toBe('Online');
  });

  it('stops a reply from the composer', async () => {
    await sendPrompt('Hello agent');
    api.delta('Partial');
    await fixture.whenStable();

    (element.querySelector('app-chat-composer button') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(element.textContent).toContain('You stopped this response.');
    expect(api.isSubscribed).toBe(false);
  });

  it('sends a suggested prompt', async () => {
    (element.querySelector('app-chat-welcome button') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(api.lastRequest.prompt).toContain('business data');
  });
});
