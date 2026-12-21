import { Subject, of } from 'rxjs';
import type { Observable } from 'rxjs';

import { SkillsApi, SkillsApiError } from '../app/core/api/skills-api';
import type { SkillsApiErrorCode } from '../app/core/api/skills-api';
import type { AgentSkill, SkillChanges, SkillDraft } from '../app/core/models/skill.models';

interface Call {
  readonly method: 'list' | 'create' | 'update' | 'remove';
  readonly args: readonly unknown[];
  readonly response: Subject<unknown>;
}

/**
 * Controllable stand-in for the skills backend. Each request stays open
 * until the test answers it with `succeed()` or `fail()`, so the
 * optimistic state can be checked while the request is in flight.
 */
export class FakeSkillsApi extends SkillsApi {
  readonly calls: Call[] = [];

  /** With `skills`, `list()` answers immediately with them. */
  constructor(private readonly skills?: readonly AgentSkill[]) {
    super();
  }

  list(): Observable<readonly AgentSkill[]> {
    return this.skills ? of(this.skills) : this.record('list', []);
  }

  create(draft: SkillDraft): Observable<AgentSkill> {
    return this.record('create', [draft]);
  }

  update(id: string, changes: SkillChanges, expectedVersion: number): Observable<AgentSkill> {
    return this.record('update', [id, changes, expectedVersion]);
  }

  remove(id: string, expectedVersion: number): Observable<void> {
    return this.record('remove', [id, expectedVersion]);
  }

  /** Requests that have been sent but not answered. */
  get open(): Call[] {
    return this.calls.filter((call) => !call.response.closed && !call.response.isStopped);
  }

  get lastCall(): Call {
    const call = this.calls.at(-1);
    if (!call) {
      throw new Error('No request was sent');
    }
    return call;
  }

  succeed(value?: unknown, call = this.oldestOpen()): void {
    call.response.next(value);
    call.response.complete();
  }

  fail(code: SkillsApiErrorCode = 'network', current?: AgentSkill, call = this.oldestOpen()): void {
    call.response.error(new SkillsApiError(code, `Simulated ${code} error`, current));
  }

  private oldestOpen(): Call {
    const call = this.open[0];
    if (!call) {
      throw new Error('No open request');
    }
    return call;
  }

  private record<T>(method: Call['method'], args: readonly unknown[]): Observable<T> {
    const response = new Subject<unknown>();
    this.calls.push({ method, args, response });
    return response as Subject<T>;
  }
}
