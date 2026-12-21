export const PERMISSIONS = ['chat:use', 'skills:manage'] as const;
export type Permission = (typeof PERMISSIONS)[number];

export interface User {
  readonly id: string;
  readonly name: string;
  readonly team: string;
  readonly permissions: readonly Permission[];
}

/** Narrows untrusted data (e.g. from storage) to a User. */
export function isUser(value: unknown): value is User {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const user = value as Record<string, unknown>;
  return (
    typeof user['id'] === 'string' &&
    typeof user['name'] === 'string' &&
    typeof user['team'] === 'string' &&
    Array.isArray(user['permissions']) &&
    user['permissions'].every((p) => (PERMISSIONS as readonly unknown[]).includes(p))
  );
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase() ?? '')
    .join('');
}
