import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { ChatComposer } from './chat-composer';

describe('ChatComposer', () => {
  let fixture: ComponentFixture<ChatComposer>;
  let textarea: HTMLTextAreaElement;
  let button: HTMLButtonElement;
  let sent: string[];
  let stops: number;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ChatComposer);
    sent = [];
    stops = 0;
    fixture.componentInstance.send.subscribe((prompt) => sent.push(prompt));
    fixture.componentInstance.stop.subscribe(() => stops++);
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    textarea = element.querySelector('textarea') as HTMLTextAreaElement;
    button = element.querySelector('button') as HTMLButtonElement;
  });

  async function type(text: string): Promise<void> {
    textarea.value = text;
    textarea.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  function pressEnter(init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true, ...init });
    textarea.dispatchEvent(event);
    return event;
  }

  it('has an accessible label', () => {
    const label = (fixture.nativeElement as HTMLElement).querySelector('label[for="chat-prompt"]');
    expect(label?.textContent?.trim()).toBe('Message the assistant');
  });

  it('marks Send unavailable while the prompt is blank', async () => {
    await type('   ');

    expect(button.textContent?.trim()).toBe('Send');
    expect(button.getAttribute('aria-disabled')).toBe('true');

    button.click();
    expect(sent).toEqual([]);
  });

  it('sends the trimmed prompt on Enter and clears the input', async () => {
    await type('  Hello agent  ');

    const event = pressEnter();
    await fixture.whenStable();

    expect(event.defaultPrevented).toBe(true);
    expect(sent).toEqual(['Hello agent']);
    expect(textarea.value).toBe('');
  });

  it('keeps Shift+Enter for new lines', async () => {
    await type('Line one');

    const event = pressEnter({ shiftKey: true });

    expect(event.defaultPrevented).toBe(false);
    expect(sent).toEqual([]);
  });

  it('turns the button into Stop while a reply is streaming', async () => {
    await type('Draft the next question');
    fixture.componentRef.setInput('isStreaming', true);
    await fixture.whenStable();

    expect(button.textContent?.trim()).toBe('Stop');
    pressEnter();
    expect(sent).toEqual([]);

    button.click();
    expect(stops).toBe(1);
    expect(textarea.value).toBe('Draft the next question');
  });
});
