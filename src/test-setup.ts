// Browser APIs that jsdom does not implement.
import { FakeResizeObserver } from './testing/fake-resize-observer';

globalThis.ResizeObserver = FakeResizeObserver;

Element.prototype.scrollTo ??= function scrollTo(): void {
  // No layout in jsdom; tests that care about scrolling stub this per element.
};

window.matchMedia ??= (query: string): MediaQueryList =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }) as MediaQueryList;
