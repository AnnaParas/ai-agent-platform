import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-chat-page',
  template: `<h1 class="visually-hidden">Agent chat</h1>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatPage {}
