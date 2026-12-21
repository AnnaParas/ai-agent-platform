import { TestBed } from '@angular/core/testing';

import type { User } from '../app/core/auth/auth.models';
import { AuthStore } from '../app/core/auth/auth.store';
import { MOCK_ACCOUNTS } from '../app/core/auth/mock-accounts';

export const ADMIN = MOCK_ACCOUNTS[0] as User;
export const ANALYST = MOCK_ACCOUNTS[1] as User;

/** Signs in for a test. Call after configureTestingModule, before injecting stores. */
export function signInAs(user: User = ADMIN): InstanceType<typeof AuthStore> {
  const auth = TestBed.inject(AuthStore);
  auth.signIn(user);
  return auth;
}
