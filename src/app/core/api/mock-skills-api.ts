import { Injectable, signal } from '@angular/core';
import { defer, delay, dematerialize, materialize, of, throwError } from 'rxjs';
import type { Observable } from 'rxjs';

import { SKILL_LIMITS } from '../models/skill.models';
import type { AgentSkill, SkillChanges, SkillDraft } from '../models/skill.models';
import { SkillsApi, SkillsApiError } from './skills-api';

/** Simulated round trip, long enough to see the optimistic update land first. */
export const MOCK_LATENCY_MS = 700;

/**
 * Failure the mock server injects into every write, so rollback can be
 * demonstrated: `network` fails the request, `conflict` behaves as if
 * someone else edited the skill a moment earlier.
 */
export type SimulatedFailure = 'none' | 'network' | 'conflict';

const SEED_TIME = Date.UTC(2026, 10, 3, 9, 0);

const SEED_SKILLS: readonly AgentSkill[] = [
  {
    id: 'skill-code-assistant',
    name: 'Code Assistant',
    description: 'Helps developers write clean, maintainable and efficient code.',
    category: 'Development',
    icon: 'code',
    instructions: [
      'Suggest code that follows the conventions already used in the project.',
      'Explain the reasoning behind each recommendation.',
    ],
    settings: { responseFormat: 'prose', requiresConfirmation: false },
    enabled: true,
    version: 1,
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  },
  {
    id: 'skill-data-analyst',
    name: 'Data Analyst',
    description: 'Analyzes datasets and turns them into business insights.',
    category: 'Analytics',
    icon: 'chart',
    instructions: [
      'Identify trends and outliers before drawing conclusions.',
      'Cite the source of every figure.',
    ],
    settings: { responseFormat: 'table', requiresConfirmation: false },
    enabled: true,
    version: 1,
    createdAt: SEED_TIME + 1,
    updatedAt: SEED_TIME + 1,
  },
  {
    id: 'skill-report-generator',
    name: 'Report Generator',
    description: 'Creates structured reports and executive summaries.',
    category: 'Reporting',
    icon: 'file',
    instructions: [
      'Open with a three-sentence executive summary.',
      'End with clear, owner-assigned recommendations.',
    ],
    settings: { responseFormat: 'bullets', requiresConfirmation: true },
    enabled: true,
    version: 1,
    createdAt: SEED_TIME + 2,
    updatedAt: SEED_TIME + 2,
  },
  {
    id: 'skill-documentation-writer',
    name: 'Documentation Writer',
    description: 'Writes technical documentation, guides and explanations.',
    category: 'Documentation',
    icon: 'book',
    instructions: ['Write for a reader who is new to the system.'],
    settings: { responseFormat: 'prose', requiresConfirmation: false },
    enabled: false,
    version: 1,
    createdAt: SEED_TIME + 3,
    updatedAt: SEED_TIME + 3,
  },
];

/**
 * In-memory stand-in for the skills REST API. It enforces versions like a
 * real server would, and returns copies so the client can never mutate
 * server state by reference.
 */
@Injectable()
export class MockSkillsApi extends SkillsApi {
  private readonly db = new Map(SEED_SKILLS.map((skill) => [skill.id, skill]));

  /** Set from the skills page to demonstrate rollback. */
  readonly simulatedFailure = signal<SimulatedFailure>('none');

  list(): Observable<readonly AgentSkill[]> {
    return this.respond(() => [...this.db.values()].map(copy));
  }

  create(draft: SkillDraft): Observable<AgentSkill> {
    return this.respond(() => {
      this.failIfSimulated();
      const now = Date.now();
      const skill: AgentSkill = {
        ...copy(draft),
        id: `skill-${crypto.randomUUID()}`,
        enabled: true,
        version: 1,
        createdAt: now,
        updatedAt: now,
      };
      this.db.set(skill.id, skill);
      return copy(skill);
    });
  }

  update(id: string, changes: SkillChanges, expectedVersion: number): Observable<AgentSkill> {
    return this.respond(() => {
      const current = this.checkVersion(id, expectedVersion);
      const updated: AgentSkill = {
        ...current,
        ...copy(changes),
        version: current.version + 1,
        updatedAt: Date.now(),
      };
      this.db.set(id, updated);
      return copy(updated);
    });
  }

  remove(id: string, expectedVersion: number): Observable<void> {
    return this.respond(() => {
      this.checkVersion(id, expectedVersion);
      this.db.delete(id);
    });
  }

  /** Runs the handler when subscribed and delivers its result or error after the latency. */
  private respond<T>(handler: () => T): Observable<T> {
    return defer(() => {
      try {
        return of(handler());
      } catch (error) {
        return throwError(() => error);
      }
    }).pipe(materialize(), delay(MOCK_LATENCY_MS), dematerialize());
  }

  private checkVersion(id: string, expectedVersion: number): AgentSkill {
    const stored = this.db.get(id);
    if (!stored) {
      throw new SkillsApiError('not-found', 'This skill no longer exists.');
    }
    this.failIfSimulated(stored);
    // Re-read: a simulated conflict changes the stored skill.
    const current = this.db.get(id) ?? stored;
    if (current.version !== expectedVersion) {
      throw new SkillsApiError(
        'conflict',
        'This skill was changed by someone else.',
        copy(current),
      );
    }
    return current;
  }

  private failIfSimulated(skill?: AgentSkill): void {
    switch (this.simulatedFailure()) {
      case 'network':
        throw new SkillsApiError('network', 'The server could not be reached.');
      case 'conflict':
        // Someone else edits the skill just before this request arrives.
        if (skill) {
          this.db.set(skill.id, {
            ...skill,
            description: withColleagueNote(skill.description),
            version: skill.version + 1,
            updatedAt: Date.now(),
          });
        }
        return;
      case 'none':
        return;
    }
  }
}

/** Marks the description the simulated colleague changed. */
export const COLLEAGUE_NOTE = '(Updated by a colleague.)';

/**
 * Adds the colleague's note once, however many conflicts are simulated,
 * and keeps the result within the description limit so the form accepts it.
 */
function withColleagueNote(description: string): string {
  if (description.endsWith(COLLEAGUE_NOTE)) {
    return description;
  }
  const room = SKILL_LIMITS.descriptionMaxLength - COLLEAGUE_NOTE.length - 1;
  const base =
    description.length > room ? `${description.slice(0, room - 1).trimEnd()}…` : description;
  return `${base} ${COLLEAGUE_NOTE}`;
}

function copy<T>(value: T): T {
  return structuredClone(value);
}
