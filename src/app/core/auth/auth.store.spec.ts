import { TestBed } from '@angular/core/testing';

import { ADMIN, ANALYST } from '../../../testing/auth';
import { AuthStore, SESSION_KEY } from './auth.store';

describe('AuthStore', () => {
  const create = () => TestBed.inject(AuthStore);

  it('starts signed out', () => {
    const auth = create();

    expect(auth.user()).toBeNull();
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.hasPermission('chat:use')).toBe(false);
  });

  it('keeps the session for the browser tab and restores it', () => {
    create().signIn(ADMIN);
    TestBed.resetTestingModule();

    expect(create().user()).toEqual(ADMIN);
  });

  it('ignores a stored session that is malformed or tampered with', () => {
    sessionStorage.setItem(SESSION_KEY, '{not json');
    expect(create().user()).toBeNull();

    TestBed.resetTestingModule();
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ ...ADMIN, permissions: ['skills:manage', 'root'] }),
    );
    expect(create().user()).toBeNull();
  });

  it('checks permissions of the signed-in user', () => {
    const auth = create();

    auth.signIn(ANALYST);

    expect(auth.hasPermission('chat:use')).toBe(true);
    expect(auth.hasPermission('skills:manage')).toBe(false);
  });

  it('clears the session on sign-out', () => {
    const auth = create();
    auth.signIn(ADMIN);

    auth.signOut();

    expect(auth.user()).toBeNull();
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });
});
