import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { ToastStore } from '../../core/notifications/toast.store';
import { ToastOutlet } from './toast-outlet';

describe('ToastOutlet', () => {
  let fixture: ComponentFixture<ToastOutlet>;
  let store: InstanceType<typeof ToastStore>;
  let host: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ToastOutlet);
    store = TestBed.inject(ToastStore);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  const region = (politeness: string): HTMLElement =>
    host.querySelector(`[aria-live="${politeness}"]`) as HTMLElement;

  it('is a labelled region with both live regions present before any toast', () => {
    expect(host.getAttribute('role')).toBe('region');
    expect(host.getAttribute('aria-label')).toBe('Notifications');
    expect(region('assertive')).not.toBeNull();
    expect(region('polite')).not.toBeNull();
  });

  it('announces errors assertively and other toasts politely', async () => {
    store.show({ tone: 'error', title: "Couldn't save" });
    store.show({ tone: 'success', title: 'Skill created' });
    await fixture.whenStable();

    expect(region('assertive').textContent).toContain("Couldn't save");
    expect(region('polite').textContent).toContain('Skill created');
    expect(region('polite').textContent).not.toContain("Couldn't save");
  });

  it('runs the action from its button', async () => {
    const run = jest.fn();
    store.show({ tone: 'error', title: 'Failed', action: { label: 'Retry', run } });
    await fixture.whenStable();

    const button = [...host.querySelectorAll('button')].find(
      (candidate) => candidate.textContent?.trim() === 'Retry',
    );
    button?.click();
    await fixture.whenStable();

    expect(run).toHaveBeenCalledTimes(1);
    expect(host.querySelectorAll('app-toast-item')).toHaveLength(0);
  });

  it('dismisses with a labelled close button', async () => {
    store.show({ tone: 'error', title: 'Failed' });
    await fixture.whenStable();

    (host.querySelector('[aria-label="Dismiss notification"]') as HTMLButtonElement).click();
    await fixture.whenStable();

    expect(store.toasts()).toHaveLength(0);
  });

  it('pauses auto-dismiss while focus is inside', async () => {
    const pause = jest.spyOn(store, 'pause');
    store.show({ tone: 'info', title: 'Note' });
    await fixture.whenStable();

    (host.querySelector('button') as HTMLButtonElement).focus();

    expect(pause).toHaveBeenCalled();
  });
});
