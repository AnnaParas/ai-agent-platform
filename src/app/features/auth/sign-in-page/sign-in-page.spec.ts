import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { AuthStore } from '../../../core/auth/auth.store';
import { SignInPage } from './sign-in-page';

@Component({ template: 'workspace', changeDetection: ChangeDetectionStrategy.OnPush })
class WorkspaceStub {}

describe('SignInPage', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'sign-in', component: SignInPage },
          { path: '**', component: WorkspaceStub },
        ]),
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  const accountButton = (name: string) =>
    [...(harness.routeNativeElement as HTMLElement).querySelectorAll('button')].find((b) =>
      b.textContent?.includes(`Continue as ${name}`),
    ) as HTMLButtonElement;

  it('has a single h1 and one button per demo account', async () => {
    await harness.navigateByUrl('/sign-in');
    const page = harness.routeNativeElement as HTMLElement;

    expect(page.querySelectorAll('h1')).toHaveLength(1);
    expect(accountButton('Maya Patel')).toBeDefined();
    expect(accountButton('Sam Lee').textContent).toContain('cannot manage agent skills');
  });

  it('signs in and continues to the page the user asked for', async () => {
    await harness.navigateByUrl('/sign-in?returnUrl=%2Fskills');

    accountButton('Maya Patel').click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(AuthStore).user()?.name).toBe('Maya Patel');
    expect(TestBed.inject(Router).url).toBe('/skills');
  });

  it('never follows a return URL that leaves the app', async () => {
    await harness.navigateByUrl('/sign-in?returnUrl=%2F%2Fevil.example');

    accountButton('Sam Lee').click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/');
  });
});
