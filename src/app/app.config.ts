import type { ApplicationConfig } from '@angular/core';
import { provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { ChatApi } from './core/api/chat-api';
import { MockChatApi } from './core/api/mock-chat-api';
import { MockSkillsApi } from './core/api/mock-skills-api';
import { SkillsApi } from './core/api/skills-api';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // Swap for a real HTTP/SSE implementation without touching the store or UI.
    { provide: ChatApi, useClass: MockChatApi },
    MockSkillsApi,
    // The skills page uses MockSkillsApi directly for its failure simulation.
    { provide: SkillsApi, useExisting: MockSkillsApi },
  ],
};
