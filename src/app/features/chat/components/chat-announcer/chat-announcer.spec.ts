import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { ChatApi } from '../../../../core/api/chat-api';
import { SkillsApi } from '../../../../core/api/skills-api';
import { FakeChatApi } from '../../../../../testing/fake-chat-api';
import { FakeSkillsApi } from '../../../../../testing/fake-skills-api';
import { ChatStore, STREAM_ERROR_MESSAGE } from '../../store/chat.store';
import { ANNOUNCE_DELAY_MS, ChatAnnouncer } from './chat-announcer';

describe('ChatAnnouncer', () => {
  let fixture: ComponentFixture<ChatAnnouncer>;
  let store: InstanceType<typeof ChatStore>;
  let api: FakeChatApi;

  beforeEach(async () => {
    api = new FakeChatApi();
    TestBed.configureTestingModule({
      providers: [
        { provide: ChatApi, useValue: api },
        { provide: SkillsApi, useValue: new FakeSkillsApi([]) },
      ],
    });
    store = TestBed.inject(ChatStore);
    fixture = TestBed.createComponent(ChatAnnouncer);
    await settle();
  });

  /** Lets effects run and waits out the announcement delay. */
  async function settle(): Promise<void> {
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, ANNOUNCE_DELAY_MS + 10));
    await fixture.whenStable();
  }

  const liveRegion = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector('[aria-live]') as HTMLElement;

  it('is a polite, atomic live region that starts empty', () => {
    expect(liveRegion().getAttribute('aria-live')).toBe('polite');
    expect(liveRegion().getAttribute('aria-atomic')).toBe('true');
    expect(liveRegion().textContent?.trim()).toBe('');
  });

  it('announces when a reply starts and not on every token', async () => {
    store.sendPrompt('Hello');
    await settle();
    expect(liveRegion().textContent?.trim()).toBe('The assistant is responding.');

    api.delta('Hi ');
    api.delta('there');
    await settle();
    expect(liveRegion().textContent?.trim()).toBe('The assistant is responding.');
  });

  it('announces the finished reply', async () => {
    store.sendPrompt('Hello');
    api.delta('Hi there');
    api.done();
    await settle();

    expect(liveRegion().textContent?.trim()).toBe('The assistant replied: Hi there');
  });

  it('does not read out a reply that finished before the view was created', async () => {
    store.sendPrompt('Hello');
    api.done();
    fixture.destroy();

    fixture = TestBed.createComponent(ChatAnnouncer);
    await settle();

    expect(liveRegion().textContent?.trim()).toBe('');
  });

  it('announces a failed reply', async () => {
    store.sendPrompt('Hello');
    await settle();
    api.fail();
    await settle();

    expect(liveRegion().textContent?.trim()).toBe(STREAM_ERROR_MESSAGE);
  });

  it('announces a stopped reply', async () => {
    store.sendPrompt('Hello');
    await settle();
    store.stopGeneration();
    await settle();

    expect(liveRegion().textContent?.trim()).toBe('Response stopped.');
  });
});
