import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { safeReturnUrl } from '../../../core/auth/auth.guards';
import { initialsOf } from '../../../core/auth/auth.models';
import type { User } from '../../../core/auth/auth.models';
import { AuthStore } from '../../../core/auth/auth.store';
import { MOCK_ACCOUNTS } from '../../../core/auth/mock-accounts';

/** Mock single sign-on: pick a demo account instead of entering credentials. */
@Component({
  selector: 'app-sign-in-page',
  templateUrl: './sign-in-page.html',
  styleUrl: './sign-in-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInPage {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly accounts = MOCK_ACCOUNTS;
  protected readonly initialsOf = initialsOf;

  protected describe(user: User): string {
    return user.permissions.includes('skills:manage')
      ? 'Can chat and manage agent skills'
      : 'Can chat; cannot manage agent skills';
  }

  protected async signIn(user: User): Promise<void> {
    this.auth.signIn(user);
    const returnUrl = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
    await this.router.navigateByUrl(returnUrl);
  }
}
