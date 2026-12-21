import { ChangeDetectionStrategy, Component, output } from '@angular/core';

interface SuggestedPrompt {
  readonly title: string;
  readonly description: string;
  readonly prompt: string;
}

const SUGGESTED_PROMPTS: readonly SuggestedPrompt[] = [
  {
    title: 'Analyze business data',
    description: 'Find trends, outliers, and key drivers.',
    prompt: 'Analyze our latest business data and highlight trends, outliers and key drivers.',
  },
  {
    title: 'Generate a report',
    description: 'Turn findings into a structured draft.',
    prompt: 'Generate a structured report from our quarterly findings.',
  },
  {
    title: 'Help me with a technical task',
    description: 'Debug an issue or plan a solution.',
    prompt: 'Help me with a technical task: I need to debug an issue in our system.',
  },
];

export function greetingFor(hour: number): string {
  if (hour < 12) {
    return 'Good morning';
  }
  return hour < 18 ? 'Good afternoon' : 'Good evening';
}

/** Empty conversation state with suggested prompts. */
@Component({
  selector: 'app-chat-welcome',
  templateUrl: './chat-welcome.html',
  styleUrl: './chat-welcome.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatWelcome {
  readonly promptSelected = output<string>();

  protected readonly greeting = greetingFor(new Date().getHours());
  protected readonly suggestions = SUGGESTED_PROMPTS;
}
