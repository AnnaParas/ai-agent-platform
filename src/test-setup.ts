import { setupZonelessTestEnv } from 'jest-preset-angular/setup-env/zoneless';
import { deserialize, serialize } from 'node:v8';

setupZonelessTestEnv();

// Browser APIs that jsdom does not implement.
import { FakeResizeObserver } from './testing/fake-resize-observer';

globalThis.ResizeObserver = FakeResizeObserver;

// Browsers and Node have structuredClone; Jest's jsdom environment hides it.
globalThis.structuredClone ??= <T>(value: T): T => deserialize(serialize(value)) as T;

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

// jsdom has <dialog> but not its modal methods: open/close by attribute and
// fire `close`, like a browser.
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement): void {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement): void {
  if (this.hasAttribute('open')) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  }
};

// Sessions are kept in sessionStorage; start every test signed out.
afterEach(() => sessionStorage.clear());
