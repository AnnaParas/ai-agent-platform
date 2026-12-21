/**
 * Stand-in for ResizeObserver (jsdom has none). Tests call `triggerAll()`
 * to simulate the browser reporting a size change.
 */
export class FakeResizeObserver implements ResizeObserver {
  static readonly instances = new Set<FakeResizeObserver>();

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.add(this);
  }

  static triggerAll(): void {
    for (const observer of FakeResizeObserver.instances) {
      observer.callback([], observer);
    }
  }

  observe(): void {
    // Size changes are triggered manually.
  }

  unobserve(): void {
    // Nothing to stop.
  }

  disconnect(): void {
    FakeResizeObserver.instances.delete(this);
  }
}
