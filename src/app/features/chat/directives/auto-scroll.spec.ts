import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { FakeResizeObserver } from '../../../../testing/fake-resize-observer';
import { AutoScroll } from './auto-scroll';

@Component({
  imports: [AutoScroll],
  template: `<div class="scroller" [appAutoScroll]="key()"><div class="content"></div></div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class HostComponent {
  readonly key = signal('a');
  readonly autoScroll = viewChild.required(AutoScroll);
}

/** Gives the scroller a fake layout: a viewport of 400px over `contentHeight`. */
class FakeScrollGeometry {
  contentHeight = 1000;
  readonly clientHeight = 400;
  scrollTop = 0;

  constructor(private readonly element: HTMLElement) {
    Object.defineProperties(element, {
      scrollHeight: { configurable: true, get: () => this.contentHeight },
      clientHeight: { configurable: true, get: () => this.clientHeight },
      scrollTop: { configurable: true, get: () => this.scrollTop },
    });
    // Like a browser, programmatic scrolling also fires a scroll event.
    element.scrollTo = ((options: ScrollToOptions) => {
      this.scrollTop = Math.min(options.top ?? 0, this.maxScrollTop);
      element.dispatchEvent(new Event('scroll'));
    }) as typeof element.scrollTo;
  }

  get maxScrollTop(): number {
    return this.contentHeight - this.clientHeight;
  }

  /** Simulates the user scrolling to a position. */
  userScrollTo(top: number): void {
    this.scrollTop = top;
    this.element.dispatchEvent(new Event('scroll'));
  }

  /** Simulates content growing (e.g. a token arriving). */
  grow(by: number): void {
    this.contentHeight += by;
    FakeResizeObserver.triggerAll();
  }
}

describe('AutoScroll', () => {
  let fixture: ComponentFixture<HostComponent>;
  let geometry: FakeScrollGeometry;

  beforeEach(async () => {
    fixture = TestBed.createComponent(HostComponent);
    const scroller = (fixture.nativeElement as HTMLElement).querySelector(
      '.scroller',
    ) as HTMLElement;
    geometry = new FakeScrollGeometry(scroller);
    await fixture.whenStable();
  });

  const autoScroll = (): AutoScroll => fixture.componentInstance.autoScroll();

  it('follows new content while pinned to the bottom', () => {
    geometry.grow(200);

    expect(autoScroll().pinned()).toBe(true);
    expect(geometry.scrollTop).toBe(geometry.maxScrollTop);
  });

  it('releases the pin when the user scrolls up, and stops following', () => {
    geometry.grow(0);
    geometry.userScrollTo(100);

    expect(autoScroll().pinned()).toBe(false);

    geometry.grow(300);
    expect(geometry.scrollTop).toBe(100);
  });

  it('pins again when the user scrolls back near the bottom', () => {
    geometry.grow(0);
    geometry.userScrollTo(100);
    geometry.userScrollTo(geometry.maxScrollTop - 10);

    expect(autoScroll().pinned()).toBe(true);
  });

  it('scrollToBottom pins and jumps to the newest content', () => {
    geometry.grow(0);
    geometry.userScrollTo(100);

    autoScroll().scrollToBottom();

    expect(autoScroll().pinned()).toBe(true);
    expect(geometry.scrollTop).toBe(geometry.maxScrollTop);
  });

  it('re-pins when the key changes (switching conversation)', async () => {
    geometry.grow(0);
    geometry.userScrollTo(100);

    fixture.componentInstance.key.set('b');
    await fixture.whenStable();

    expect(autoScroll().pinned()).toBe(true);
  });
});
