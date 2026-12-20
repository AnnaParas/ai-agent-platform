import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Chat · AI Agent Platform',
    loadComponent: () =>
      import('./features/chat/pages/chat-page/chat-page').then((m) => m.ChatPage),
  },
  {
    path: 'skills',
    title: 'Agent Skills · AI Agent Platform',
    loadComponent: () =>
      import('./features/skills/pages/skills-page/skills-page').then((m) => m.SkillsPage),
  },
  { path: '**', redirectTo: '' },
];
