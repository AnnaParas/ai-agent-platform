import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Sidebar } from './sidebar';

describe('Sidebar', () => {
  let fixture: ComponentFixture<Sidebar>;
  let element: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Sidebar);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('shows an empty state when there are no conversations', () => {
    expect(element.querySelector('.recent__empty')?.textContent).toContain('No conversations yet');
  });

  it('lists conversations and marks the current one', async () => {
    fixture.componentRef.setInput('conversations', [
      { id: 'a', title: 'Quarterly review' },
      { id: 'b', title: 'Cloud migration risks' },
    ]);
    fixture.componentRef.setInput('activeConversationId', 'b');
    await fixture.whenStable();

    const items = Array.from(element.querySelectorAll<HTMLButtonElement>('.conversation'));
    expect(items.map((item) => item.textContent?.trim())).toEqual([
      'Quarterly review',
      'Cloud migration risks',
    ]);
    expect(items.map((item) => item.getAttribute('aria-current'))).toEqual([null, 'true']);
  });

  it('emits the id of a chosen conversation', async () => {
    fixture.componentRef.setInput('conversations', [{ id: 'a', title: 'Quarterly review' }]);
    await fixture.whenStable();
    const chosen: string[] = [];
    fixture.componentInstance.conversationSelected.subscribe((id) => chosen.push(id));

    element.querySelector<HTMLButtonElement>('.conversation')?.click();

    expect(chosen).toEqual(['a']);
  });
});
