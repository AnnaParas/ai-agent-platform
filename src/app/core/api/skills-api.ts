import type { Observable } from 'rxjs';

import type { AgentSkill, SkillChanges, SkillDraft } from '../models/skill.models';

/** Why a skills request failed; decides how the store recovers. */
export type SkillsApiErrorCode =
  /** The request did not reach the server or the server failed. Safe to retry. */
  | 'network'
  /** The skill was changed elsewhere since it was loaded (version mismatch). */
  | 'conflict'
  /** The skill no longer exists on the server. */
  | 'not-found';

export class SkillsApiError extends Error {
  constructor(
    readonly code: SkillsApiErrorCode,
    message: string,
    /** For conflicts: the server's current copy, so the client can catch up. */
    readonly current?: AgentSkill,
  ) {
    super(message);
    this.name = 'SkillsApiError';
  }
}

/**
 * Port for the skills backend (a REST resource in a real deployment:
 * GET/POST /skills, PATCH/DELETE /skills/:id with an If-Match version).
 *
 * Every call emits once and completes, or errors with a SkillsApiError.
 */
export abstract class SkillsApi {
  abstract list(): Observable<readonly AgentSkill[]>;

  abstract create(draft: SkillDraft): Observable<AgentSkill>;

  /** Applies `changes` only if the server copy is still at `expectedVersion`. */
  abstract update(
    id: string,
    changes: SkillChanges,
    expectedVersion: number,
  ): Observable<AgentSkill>;

  abstract remove(id: string, expectedVersion: number): Observable<void>;
}
