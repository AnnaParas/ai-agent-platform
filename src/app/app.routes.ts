import type { Routes } from '@angular/router';

import {
  authGuard,
  guestGuard,
  permissionGuard,
  unsavedChangesGuard,
} from './core/auth/auth.guards';

export const routes: Routes = [
  {
    path: 'sign-in',
    title: 'Sign in · AI Agent Platform',
    canMatch: [guestGuard],
    loadComponent: () =>
      import('./features/auth/sign-in-page/sign-in-page').then((m) => m.SignInPage),
  },
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
      {
        path: '',
        title: 'Chat · AI Agent Platform',
        loadComponent: () =>
          import('./features/chat/pages/chat-page/chat-page').then((m) => m.ChatPage),
      },
      {
        path: 'skills',
        title: 'Agent Skills · AI Agent Platform',
        canActivate: [permissionGuard('skills:manage', 'Agent Skills')],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('./features/skills/pages/skills-page/skills-page').then((m) => m.SkillsPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
