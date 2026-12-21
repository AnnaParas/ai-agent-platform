import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { ADMIN, signInAs } from '../testing/auth';
import { FakeChatApi } from '../testing/fake-chat-api';
import { FakeSkillsApi } from '../testing/fake-skills-api';
import { App } from './app';
import { ChatApi } from './core/api/chat-api';
import { SkillsApi } from './core/api/skills-api';
import { routes } from './app.routes';

describe('App shell', () => {
  let fixture: ComponentFixture<App>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        { provide: ChatApi, useClass: FakeChatApi },
        { provide: SkillsApi, useValue: new FakeSkillsApi([]) },
      ],
    }).compileComponents();

    signInAs(ADMIN);
    fixture = TestBed.createComponent(App);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  const query = <T extends HTMLElement>(selector: string): T => {
    const found = element.querySelector<T>(selector);
    if (!found) {
      throw new Error(`Element not found: ${selector}`);
    }
    return found;
  };

  it('renders a main landmark and a skip link that focuses it', () => {
    const main = query<HTMLElement>('main#main-content');

    query<HTMLAnchorElement>('.skip-link').click();

    expect(document.activeElement).toBe(main);
  });

  it('opens the navigation drawer and makes the page content inert', async () => {
    const menuButton = query<HTMLButtonElement>('.topbar__menu');
    expect(menuButton.getAttribute('aria-expanded')).toBe('false');

    menuButton.click();
    await fixture.whenStable();

    expect(menuButton.getAttribute('aria-expanded')).toBe('true');
    expect(query<HTMLElement>('.shell__content').inert).toBe(true);
  });

  it('closes the drawer on Escape and returns focus to the menu button', async () => {
    // jsdom does not apply media queries, so show the mobile top bar manually;
    // hidden elements cannot receive focus.
    query<HTMLElement>('.topbar').style.display = 'flex';
    const menuButton = query<HTMLButtonElement>('.topbar__menu');
    menuButton.click();
    await fixture.whenStable();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();

    expect(menuButton.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menuButton);
  });

  it('marks the Agent Skills link as the current page on /skills', async () => {
    const skillsLink = query<HTMLAnchorElement>('a[href="/skills"]');
    expect(skillsLink.hasAttribute('aria-current')).toBe(false);

    await TestBed.inject(Router).navigateByUrl('/skills');
    await fixture.whenStable();

    expect(skillsLink.getAttribute('aria-current')).toBe('page');
  });

  it('signs out to the sign-in page, without the workspace shell', async () => {
    query<HTMLButtonElement>('[aria-label="Sign out"]').click();
    await fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/sign-in');
    expect(element.querySelector('app-sidebar')).toBeNull();
    expect(element.querySelector('h1')?.textContent).toContain('Sign in');
  });
});
