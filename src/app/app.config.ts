import type { ApplicationConfig } from '@angular/core';
import { provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withRouterConfig } from '@angular/router';
import { routes } from './app.routes';
import { ChatApi } from './core/api/chat-api';
import { MockChatApi } from './core/api/mock-chat-api';
import { MockSkillsApi } from './core/api/mock-skills-api';
import { SkillsApi } from './core/api/skills-api';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // When a guard cancels a Back/Forward navigation, put the URL back too.
      withRouterConfig({ canceledNavigationResolution: 'computed' }),
    ),
    // Swap for a real HTTP/SSE implementation without touching the store or UI.
    { provide: ChatApi, useClass: MockChatApi },
    MockSkillsApi,
    // The skills page uses MockSkillsApi directly for its failure simulation.
    { provide: SkillsApi, useExisting: MockSkillsApi },
  ],
};
