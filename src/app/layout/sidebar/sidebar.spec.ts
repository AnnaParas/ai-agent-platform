import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ADMIN } from '../../../testing/auth';
import { Sidebar } from './sidebar';

describe('Sidebar', () => {
  let fixture: ComponentFixture<Sidebar>;
  let element: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Sidebar);
    fixture.componentRef.setInput('user', ADMIN);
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

  it('shows the signed-in user and a sign-out button', () => {
    const signedOut: unknown[] = [];
    fixture.componentInstance.signOut.subscribe(() => signedOut.push(true));

    expect(element.querySelector('.profile__name')?.textContent).toBe('Maya Patel');
    expect(element.querySelector('.profile__avatar')?.textContent).toBe('MP');

    element.querySelector<HTMLButtonElement>('[aria-label="Sign out"]')?.click();
    expect(signedOut).toHaveLength(1);
  });

  it('shows the Agent Skills link only to users who can manage skills', async () => {
    expect(element.querySelector('a[href="/skills"]')).toBeNull();

    fixture.componentRef.setInput('canManageSkills', true);
    await fixture.whenStable();

    expect(element.querySelector('a[href="/skills"]')).not.toBeNull();
  });
});
