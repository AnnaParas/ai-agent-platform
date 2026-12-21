import { inject } from '@angular/core';
import { Router } from '@angular/router';
import type {
  CanActivateChildFn,
  CanActivateFn,
  CanDeactivateFn,
  CanMatchFn,
} from '@angular/router';

import { ToastStore } from '../notifications/toast.store';
import type { Permission } from './auth.models';
import { AuthStore } from './auth.store';

export const SIGN_IN_PATH = '/sign-in';

/**
 * Accepts only same-app paths as a post-sign-in destination, so a crafted
 * link such as /sign-in?returnUrl=//evil.example cannot redirect elsewhere.
 */
export function safeReturnUrl(value: unknown): string {
  return typeof value === 'string' &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.includes('\\') &&
    !value.startsWith(SIGN_IN_PATH)
    ? value
    : '/';
}

/** Signed-in area: otherwise go to sign-in and come back afterwards. */
export const authGuard: CanActivateChildFn = (_route, state) => {
  if (inject(AuthStore).isAuthenticated()) {
    return true;
  }
  return inject(Router).createUrlTree([SIGN_IN_PATH], {
    queryParams: { returnUrl: safeReturnUrl(state.url) },
  });
};

/** The sign-in page is for signed-out users only. */
export const guestGuard: CanMatchFn = () =>
  !inject(AuthStore).isAuthenticated() || inject(Router).createUrlTree(['/']);

/** Requires a permission; without it, explains and returns to the chat. */
export function permissionGuard(permission: Permission, feature: string): CanActivateFn {
  return () => {
    if (inject(AuthStore).hasPermission(permission)) {
      return true;
    }
    inject(ToastStore).show({
      key: `access:${permission}`,
      tone: 'warning',
      title: `You don't have access to ${feature}`,
      message: 'Ask your workspace administrator if you need it.',
    });
    return inject(Router).createUrlTree(['/']);
  };
}

/** Implemented by pages that can hold unsaved input. */
export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
  /** Asks the user; resolves true to leave and lose the changes. */
  confirmDiscard(): Promise<boolean>;
}

export const unsavedChangesGuard: CanDeactivateFn<HasUnsavedChanges> = (component) =>
  !component.hasUnsavedChanges() || component.confirmDiscard();
