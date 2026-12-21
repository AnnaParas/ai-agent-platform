# AI Agent Platform

[![CI](https://github.com/AnnaParas/ai-agent-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/AnnaParas/ai-agent-platform/actions/workflows/ci.yml)

An Angular 22 single-page app for an enterprise AI agent. It has two screens: a **chat** that streams the agent's replies, and **Agent Skills**, where users configure the skills the agent may use.

- **Design:** [Figma file](https://www.figma.com/design/NqVJwa6VgBd0KtzZToLcLZ/Deloitte---AI-Agent-Platform?node-id=1-2)
- **Stack:** Angular 22 (standalone, zoneless, signals), NgRx SignalStore, RxJS, typed reactive forms, SCSS, Jest, ESLint, Prettier, Docker with nginx, and GitHub Actions.

## Contents

- [Quick start](#quick-start)
- [Trying it out](#trying-it-out)
- [Architecture](#architecture)
- [UX and accessibility decisions](#ux-and-accessibility-decisions)
- [Security](#security)
- [Verification](#verification)
- [Docker](#docker)
- [Continuous integration](#continuous-integration)
- [Differences from the Figma design](#differences-from-the-figma-design)
- [Scaling vision](#scaling-vision)
- [Known limitations](#known-limitations)

## Quick start

Requires Node.js 22.22, 24.15 or 26 or later, which are the versions Angular 22 supports.

```bash
npm ci
npm start
```

Open http://localhost:4200.

| Script                  | What it does                                         |
| ----------------------- | ---------------------------------------------------- |
| `npm start`             | Development server with live reload                  |
| `npm test`              | Unit tests (Jest)                                    |
| `npm run test:coverage` | Unit tests with a coverage report in `coverage/`     |
| `npm run lint`          | ESLint (angular-eslint, typescript-eslint)           |
| `npm run typecheck`     | Type-checks the app and the specs                    |
| `npm run format:check`  | Prettier                                             |
| `npm run build`         | Production build in `dist/ai-agent-platform/browser` |

## Trying it out

The backend is mocked, so the app runs with no server. The mock services sit behind the same interfaces a real API client would implement.

**Sign in.** Choose one of two demo accounts:

| Account    | Team                  | Permissions                  |
| ---------- | --------------------- | ---------------------------- |
| Maya Patel | Enterprise Operations | Chat and manage agent skills |
| Sam Lee    | Finance Analytics     | Chat only                    |

**Chat**

- Send a prompt, or pick a suggested one. The reply streams in token by token, and **Stop** keeps the text received so far.
- Prompts about data, reports or technical tasks get matching canned replies.
- Type **`/error`** to make the mock server fail partway through a reply.
- Scroll up while a reply streams: the view stays where you are and a **Jump to latest** button appears.

**Agent Skills** (Maya only)

- Turn skills on and off, create, edit, delete, search and filter by category.
- The **Demo: server responses** panel below the list makes the mock server misbehave:
  - **Network failure:** every save fails. The change rolls back, and a toast offers **Retry**.
  - **Edited by someone else:** every save meets a version conflict. The colleague's copy is shown, and a toast offers **Apply my change**.
- Every save takes 700 ms, so the optimistic update is visible before the server answers.
- Signed in as Sam, opening `/skills` returns you to the chat with an explanation.

## Architecture

```
src/app/
├── core/                     Framework-free building blocks shared by features
│   ├── api/                  ChatApi and SkillsApi interfaces, plus the mocks
│   ├── auth/                 AuthStore, route guards, demo accounts
│   ├── models/               Domain types (chat, skills)
│   └── notifications/        ToastStore
├── features/
│   ├── auth/                 Sign-in page
│   ├── chat/                 ChatStore, chat page, streaming components, auto-scroll
│   └── skills/               SkillsStore, skills page, skill card, form and confirm dialogs
├── layout/                   Sidebar and toast outlet
├── app.routes.ts             Lazy routes with guards
└── app.config.ts             Providers: which API implementation to use
src/testing/                  Fakes and fixtures shared by the specs
```

### Principles

- **Standalone, zoneless and OnPush everywhere.** Change detection is driven only by signals, so a component re-renders only when a signal it reads changes.
- **State lives in NgRx SignalStores** (`ChatStore`, `SkillsStore`, `AuthStore`, `ToastStore`). Components read signals and call store methods; they hold only view state, such as whether a dialog is open.
- **Ports and adapters.** Stores depend on the abstract `ChatApi` and `SkillsApi` classes. `app.config.ts` binds them to the mocks; a real HTTP client would replace one provider line and change nothing else.
- **Types make wrong states impossible.** Chat messages are a discriminated union on `role` and `status`, so "an error without a reason" or "a user message that is streaming" cannot be expressed. `strict`, `strictTemplates` and typed reactive forms are on.

### Chat streaming and DOM stability

`ChatApi.stream()` returns an `Observable<StreamChunk>`: `delta` chunks, then exactly one `done`. Unsubscribing cancels the request, which is how **Stop** works. `MockChatApi` emits tokens on an RxJS timer.

The main performance decision is **where each token goes**:

- The text being streamed lives in its own `streamingText` signal, apart from the conversation's message array.
- Each token updates that one signal. Only the small `StreamingText` component reads it, so only that view refreshes.
- The message array changes twice per reply: once on send, adding the prompt and an empty reply, and once on finish, writing the final text and status.
- `@for (…; track message.id)` keeps every existing bubble's DOM node in place, so nothing re-renders or loses focus or text selection while a reply streams.

Other details:

- `sendPrompt` is an `rxMethod` with `exhaustMap`, so a second prompt while one is streaming is ignored.
- Chunks carry the reply's client-generated id. Late chunks from a stopped stream are dropped.
- A stream that ends without `done` is marked as interrupted rather than complete.
- The subscription belongs to the root store, not the page, so leaving the chat doesn't abandon a reply.

### Intelligent auto-scroll

The `appAutoScroll` directive ([auto-scroll.ts](src/app/features/chat/directives/auto-scroll.ts)) keeps the view pinned to the bottom while you are within 32 px of it:

- A `ResizeObserver` on the content follows growth from any cause: tokens, wrapping or images.
- Scrolling up releases the pin, so reading earlier messages isn't interrupted. **Jump to latest** pins it again.
- Sending a prompt always pins the view again.

### Optimistic updates and rollback

`SkillsStore` ([skills.store.ts](src/app/features/skills/store/skills.store.ts)) applies every change at once, then reconciles with the server:

- **Two copies of the truth.** Entities hold what the user sees; `confirmed` holds the last copy the server acknowledged. A failed write restores the confirmed copy, so the UI never shows a state the server doesn't have.
- **Optimistic concurrency.** Each skill has a `version`. Writes send `expectedVersion`, like `If-Match`, and the server answers a stale write with a conflict and its current copy.
- **Writes run one at a time per store.** A `Subject` with `concatMap` sends each write with the latest confirmed version. A server answer is applied only when no newer change for that skill is pending, so an older answer never overwrites a newer edit.
- **Actionable errors:**

  | Failure           | What the user sees                                                             |
  | ----------------- | ------------------------------------------------------------------------------ |
  | Network or server | Change rolled back; error toast with **Retry**, which resends the same change  |
  | Version conflict  | The colleague's copy becomes the truth; warning toast with **Apply my change** |
  | Not found         | The skill was deleted elsewhere: it is removed, with a warning toast           |

- **Creating** adds a draft at once, which is swapped for the server copy on success and removed on failure.

**A lesson from building it:** I first used `rxMethod` as the write queue. `rxMethod` treats an Observable or a function argument as a reactive source, so it subscribed at once and re-ran when signals changed. A unit test caught this, and a plain `Subject` with `concatMap` replaced it.

### Forms

The skill form uses typed reactive forms with `NonNullableFormBuilder`:

- The **instructions** are a `FormArray` with 1 to 10 entries; adding or removing one moves focus to the right place.
- Custom validators reject blank text and duplicate skill names.
- Errors appear after the first submit, and focus moves to the first invalid field.
- Closing with unsaved changes asks first, whether through Cancel, the close button, Escape or the browser's Back button (see [Security](#security)).

## UX and accessibility decisions

- **Keyboard and focus.**
  - A skip link leads to the main content.
  - Dialogs use the native `<dialog>` with `showModal()`, which gives a focus trap, Escape and an inert background for free.
  - Focus moves where the user needs it: into a new instruction, to **Cancel** in a delete prompt, and to the list heading after a delete.
- **Screen readers.**
  - A polite live region announces "The assistant is responding" and then the finished reply, or that it stopped or failed. It doesn't read every token.
  - Errors use an assertive region; other toasts a polite one.
  - Live regions exist from the start, because a region added together with its text is often not announced.
- **Semantics.**
  - Skill toggles are `role="switch"` with the skill name as their label.
  - Icon buttons carry visually hidden text, such as "Edit Code Assistant".
  - Invalid fields use `aria-invalid` and `aria-describedby`.
  - Busy controls use `aria-disabled`, which keeps them focusable, instead of `disabled`.
- **Toasts** pause while hovered or focused. Error toasts stay until dismissed; others close after 6 seconds. At most three show at once.
- **Responsive.** Below 900 px the sidebar becomes a drawer, and the page behind it is inert while it is open. Touch targets are at least 24 px.
- **Motion.** Smooth scrolling and transitions respect `prefers-reduced-motion`.

## Security

- **Route guards** ([auth.guards.ts](src/app/core/auth/auth.guards.ts)):
  - `authGuard` sends signed-out users to `/sign-in?returnUrl=…`.
  - `guestGuard` keeps signed-in users off the sign-in page.
  - `permissionGuard('skills:manage')` returns other users to the chat with an explanatory toast, and the Agent Skills links are hidden for them.
  - `unsavedChangesGuard` asks before leaving a skill form with unsaved changes. The router puts the URL back if the user stays.
- **No open redirect.** `safeReturnUrl` accepts only paths inside the app, so `?returnUrl=//evil.example` goes to the chat.
- **Session.** The mock sign-in is kept in `sessionStorage` and validated before use, so edited data signs the user out. Signing out clears all chat and skills data, and late server answers for the previous user are ignored.
- **Guards improve the experience; they are not the security boundary.** Any code in the browser can be bypassed, so a real API must check the same permissions on every request.
- **Content Security Policy.**
  - Angular's `autoCsp` writes a hash-based script policy into `index.html`, so only the app's own startup scripts run.
  - nginx adds `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy` and `Permissions-Policy` (see [Docker](#docker)).
- **Rendering.** Replies are rendered as text, never as HTML, so a reply can't inject markup.

## Verification

### Unit tests

```bash
npm test
npm run test:coverage
```

There are 175 tests in 23 suites, with about 94% statement and 85% branch coverage. The build fails if coverage drops below 85% of statements or 75% of branches.

- **Stores:**
  - `ChatStore`: streaming, Stop, errors, interrupted streams, late chunks, and clearing on sign-out.
  - `SkillsStore`: optimistic updates; rollback of toggles, edits and deletes; Retry; conflicts; write ordering; drafts; filters; and resetting when the user changes.
  - `AuthStore` and `ToastStore`.
- **Components** are tested through the DOM, the way a user meets them: focus management, live-region announcements, dialogs and validation.
- **Guards** are tested through a real router (`RouterTestingHarness`), including nine open-redirect cases.
- Tests use small fakes (`src/testing/`) whose calls the test resolves one by one, so timing-dependent cases are deterministic.

The project started on Vitest, Angular's default runner, and moved to Jest with `jest-preset-angular` because the brief asks for Jest or Jasmine. Only five spec files needed changes, for timer and mock calls.

### End-to-end tests

Playwright tests are not added yet. They will cover signing in, sending a prompt and seeing the reply stream, and turning a skill on and off on the Agent Skills screen.

## Docker

```bash
docker build -t ai-agent-platform .
docker run --rm -p 8080:8080 ai-agent-platform
```

Open http://localhost:8080.

- **Stage 1** (`node:24-alpine`) installs dependencies with `npm ci` in their own cached layer, then builds.
- **Stage 2** (`nginx:alpine`) serves the build as the unprivileged `nginx` user on port 8080, with a `/healthz` endpoint used by `HEALTHCHECK`.
- **[nginx/default.conf](nginx/default.conf):**
  - **SPA fallback:** routes such as `/skills` serve `index.html`. A missing file, such as an old bundle after a deploy, returns a real 404 instead of HTML.
  - **Caching:** hashed bundles and fonts are immutable for a year; `index.html` always revalidates; other files cache for an hour.
  - **Security headers** on every response ([nginx/security-headers.conf](nginx/security-headers.conf)).

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push to `main` and on pull requests into it.

1. **Lint, test and build:** `npm ci`, then format check, lint, type check, unit tests with the coverage minimum, and a production build. The coverage report is uploaded as an artifact.
2. **Docker image smoke test:** builds the image, starts it and waits for it to report healthy. It then checks the non-root user, the SPA fallback, the 404 for missing files, the cache headers and the security headers.

The workflow has read-only permissions, and a newer push cancels a run in progress.

## Differences from the Figma design

- **Skill category** is a select with a fixed list rather than free text, so filtering and icons stay consistent. The card icon is derived from the category.
- **The skill form has more fields** than the design: an ordered list of instructions and a behaviour section (response format, confirmation before automated tasks). A skill needs these to affect the agent.
- **Card icons** share one tint and turn grey when a skill is disabled, so state doesn't depend on color alone.
- **Toasts** are 360 px wide instead of 224 px, so error messages and their action fit without truncation.
- **Chat:** no attachment button, because the mock backend can't accept files. The welcome screen hides after the first message.
- **Additions** not in the design: sign-in page, sign-out button, "Jump to latest", the delete confirmation and the demo panel.

## Scaling vision

**Real streaming backend.** Replace `MockChatApi` with a client for Server-Sent Events or streamed `fetch`. Each event maps to a `StreamChunk`, and aborting the request maps to unsubscribing. The store and UI stay unchanged. Add reconnection with the last received token offset, so a dropped connection resumes instead of restarting.

**Multi-modal input and output.**

- Extend `ChatRequest` with typed attachments (`{ kind: 'image' | 'file' | 'audio', … }`), uploaded first through pre-signed URLs so large files don't go through the chat request.
- Make `StreamChunk` a wider union, such as `tool-call`, `image` and `citation`. Each assistant message would become a list of typed parts, each with its own renderer. That keeps the "one signal per streaming part" rule, so DOM stability holds.
- Render generated markdown through a sanitizing parser in a dedicated component, never with `innerHTML` from the model.

**Caching.**

- **HTTP:** hashed assets are already immutable at the edge. Skills can use `ETag`, the same value as `version`, with `If-None-Match` for cheap revalidation.
- **Client:** keep conversations and skills in IndexedDB per user for instant start-up and offline reading, then revalidate in the background (stale-while-revalidate). Timestamps are numbers and state is plain data, so it serialises without conversion.
- **Server:** prompt caching for long, stable system prompts built from enabled skills, and a semantic cache for repeated questions within a team. Answers would be keyed by user permissions, so one team's cached answer never reaches another.

**Scale of data.**

- Paginate conversations and messages from the server.
- Virtualise long message lists with the CDK virtual scroller, which needs measured, variable item heights for chat.
- Move skills search to the server once lists grow past a few hundred.

**Collaboration.** Push skill changes over a WebSocket. The version-and-conflict model already handles concurrent edits; push would only make them visible sooner.

**Platform.**

- Real OIDC sign-in, with permissions issued by the identity provider and enforced by the API.
- Feature flags for new skills, error monitoring with source maps, and web-vitals reporting.
- Split features into libraries in an Nx workspace as teams grow.

## Known limitations

- **Toasts behind dialogs.** A toast that appears while a modal dialog is open renders behind the dialog's backdrop until it closes.
- **Mock-only data.** Conversations and skills live in memory and reset on reload. The sign-in session lasts until the tab is closed.
