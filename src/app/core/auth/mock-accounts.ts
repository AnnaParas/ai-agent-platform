import type { User } from './auth.models';

/**
 * Demo accounts for the mock single sign-on. In production the identity
 * provider (e.g. Entra ID over OIDC) supplies the user and the server
 * supplies permissions; nothing here would ship.
 */
export const MOCK_ACCOUNTS: readonly User[] = [
  {
    id: 'user-maya',
    name: 'Maya Patel',
    team: 'Enterprise Operations',
    permissions: ['chat:use', 'skills:manage'],
  },
  {
    id: 'user-sam',
    name: 'Sam Lee',
    team: 'Finance Analytics',
    permissions: ['chat:use'],
  },
];
