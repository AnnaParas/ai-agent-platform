import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { ADMIN, ANALYST, signInAs } from '../../../testing/auth';
import { ToastStore } from '../notifications/toast.store';
import type { HasUnsavedChanges } from './auth.guards';
import {
  authGuard,
  guestGuard,
  permissionGuard,
  safeReturnUrl,
  unsavedChangesGuard,
} from './auth.guards';

@Component({ template: 'page', changeDetection: ChangeDetectionStrategy.OnPush })
class PageStub {}

@Component({ template: 'editor', changeDetection: ChangeDetectionStrategy.OnPush })
class EditorStub implements HasUnsavedChanges {
  dirty = false;
  answer = false;
  asked = 0;

  hasUnsavedChanges(): boolean {
    return this.dirty;
  }

  confirmDiscard(): Promise<boolean> {
    this.asked++;
    return Promise.resolve(this.answer);
  }
}

describe('route guards', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'sign-in', canMatch: [guestGuard], component: PageStub },
          {
            path: '',
            canActivateChild: [authGuard],
            children: [
              { path: '', component: PageStub },
              {
                path: 'skills',
                canActivate: [permissionGuard('skills:manage', 'Agent Skills')],
                canDeactivate: [unsavedChangesGuard],
                component: EditorStub,
              },
            ],
          },
        ]),
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  const url = () => TestBed.inject(Router).url;

  describe('authGuard', () => {
    it('sends signed-out users to sign-in, remembering where they were going', async () => {
      await harness.navigateByUrl('/skills?tab=1');

      expect(url()).toBe('/sign-in?returnUrl=%2Fskills%3Ftab%3D1');
    });

    it('lets signed-in users through', async () => {
      signInAs(ADMIN);

      await harness.navigateByUrl('/');

      expect(url()).toBe('/');
    });
  });

  describe('guestGuard', () => {
    it('sends signed-in users away from the sign-in page', async () => {
      signInAs(ADMIN);

      await harness.navigateByUrl('/sign-in');

      expect(url()).toBe('/');
    });
  });

  describe('permissionGuard', () => {
    it('allows users with the permission', async () => {
      signInAs(ADMIN);

      await harness.navigateByUrl('/skills');

      expect(url()).toBe('/skills');
    });

    it('returns users without it to the chat and explains why', async () => {
      signInAs(ANALYST);

      await harness.navigateByUrl('/skills');

      expect(url()).toBe('/');
      expect(TestBed.inject(ToastStore).toasts()[0]?.title).toBe(
        "You don't have access to Agent Skills",
      );
    });
  });

  describe('unsavedChangesGuard', () => {
    let editor: EditorStub;

    beforeEach(async () => {
      signInAs(ADMIN);
      editor = await harness.navigateByUrl('/skills', EditorStub);
    });

    it('leaves without asking when nothing is unsaved', async () => {
      await harness.navigateByUrl('/');

      expect(editor.asked).toBe(0);
      expect(url()).toBe('/');
    });

    it('stays when the user chooses to keep editing', async () => {
      editor.dirty = true;
      editor.answer = false;

      await harness.navigateByUrl('/');

      expect(editor.asked).toBe(1);
      expect(url()).toBe('/skills');
    });

    it('leaves when the user discards the changes', async () => {
      editor.dirty = true;
      editor.answer = true;

      await harness.navigateByUrl('/');

      expect(url()).toBe('/');
    });
  });
});

describe('safeReturnUrl', () => {
  it.each([
    ['/skills', '/skills'],
    ['/skills?tab=1#top', '/skills?tab=1#top'],
    ['//evil.example', '/'],
    ['/\\evil.example', '/'],
    ['https://evil.example', '/'],
    ['javascript:alert(1)', '/'],
    ['/sign-in?returnUrl=/skills', '/'],
    [null, '/'],
    [undefined, '/'],
  ])('%s → %s', (input, expected) => {
    expect(safeReturnUrl(input)).toBe(expected);
  });
});
