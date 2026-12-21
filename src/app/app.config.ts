import type { ApplicationConfig } from '@angular/core';
import { provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { ChatApi } from './core/api/chat-api';
import { MockChatApi } from './core/api/mock-chat-api';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // Swap for a real HTTP/SSE implementation without touching the store or UI.
    { provide: ChatApi, useClass: MockChatApi },
  ],
};
