import { TestBed } from '@angular/core/testing';

import { ChatWelcome, greetingFor } from './chat-welcome';

describe('ChatWelcome', () => {
  it.each([
    [8, 'Good morning'],
    [13, 'Good afternoon'],
    [20, 'Good evening'],
  ])('greets at %i:00 with "%s"', (hour, greeting) => {
    expect(greetingFor(hour)).toBe(greeting);
  });

  it('emits the full prompt of a suggestion when it is chosen', async () => {
    const fixture = TestBed.createComponent(ChatWelcome);
    const chosen: string[] = [];
    fixture.componentInstance.promptSelected.subscribe((prompt) => chosen.push(prompt));
    await fixture.whenStable();

    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll('button');
    expect(buttons).toHaveLength(3);

    buttons[1]?.click();
    expect(chosen).toEqual(['Generate a structured report from our quarterly findings.']);
  });
});
