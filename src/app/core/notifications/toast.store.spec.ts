import { TestBed } from '@angular/core/testing';

import { MAX_TOASTS, TOAST_DURATION_MS, ToastStore } from './toast.store';

describe('ToastStore', () => {
  let store: InstanceType<typeof ToastStore>;

  beforeEach(() => {
    jest.useFakeTimers();
    store = TestBed.inject(ToastStore);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('dismisses success toasts after a delay', () => {
    store.show({ tone: 'success', title: 'Saved' });

    jest.advanceTimersByTime(TOAST_DURATION_MS - 1);
    expect(store.toasts()).toHaveLength(1);

    jest.advanceTimersByTime(1);
    expect(store.toasts()).toHaveLength(0);
  });

  it('keeps error toasts until they are dismissed', () => {
    const id = store.show({ tone: 'error', title: 'Failed' });

    jest.advanceTimersByTime(TOAST_DURATION_MS * 10);
    expect(store.toasts()).toHaveLength(1);

    store.dismiss(id);
    expect(store.toasts()).toHaveLength(0);
  });

  it('pauses the countdown while the user is on the toasts', () => {
    store.show({ tone: 'info', title: 'Heads up' });
    jest.advanceTimersByTime(TOAST_DURATION_MS - 1000);

    store.pause();
    jest.advanceTimersByTime(TOAST_DURATION_MS * 2);
    expect(store.toasts()).toHaveLength(1);

    store.resume();
    jest.advanceTimersByTime(1000);
    expect(store.toasts()).toHaveLength(0);
  });

  it('replaces a toast with the same key instead of stacking', () => {
    store.show({ key: 'skill:1', tone: 'error', title: 'First' });
    store.show({ key: 'skill:1', tone: 'error', title: 'Second' });

    expect(store.toasts().map((toast) => toast.title)).toEqual(['Second']);
  });

  it(`shows at most ${MAX_TOASTS} toasts, dropping the oldest`, () => {
    for (const title of ['1', '2', '3', '4']) {
      store.show({ tone: 'info', title });
    }

    expect(store.toasts().map((toast) => toast.title)).toEqual(['2', '3', '4']);
  });

  it('runs the action and dismisses the toast', () => {
    const run = jest.fn();
    const id = store.show({ tone: 'error', title: 'Failed', action: { label: 'Retry', run } });

    store.runAction(id);

    expect(run).toHaveBeenCalledTimes(1);
    expect(store.toasts()).toHaveLength(0);
  });
});
