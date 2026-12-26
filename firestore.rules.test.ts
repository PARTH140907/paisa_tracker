// Verification specification for Forewarn Firestore security rules.
// Run against the Firebase Emulator Suite when @firebase/rules-unit-testing is installed.
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated profile read', path: '/users/alice', op: 'get', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user profile PII read', path: '/users/alice', op: 'get', actor: 'bob', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified email profile create', path: '/users/alice', op: 'create', verified: false, expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field isAdmin on profile', path: '/users/alice', op: 'create', extra: { isAdmin: true }, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Identity spoof userId on transaction', path: '/users/alice/transactions/tx_1', op: 'create', userId: 'bob', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Client-forged createdAt timestamp', path: '/users/alice/transactions/tx_1', op: 'create', forgedTime: true, expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Negative transaction amount', path: '/users/alice/transactions/tx_1', op: 'create', amount: -500, expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Malformed date string', path: '/users/alice/transactions/tx_1', op: 'create', date: '26/12/2026', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Oversized 500-char note', path: '/users/alice/transactions/tx_1', op: 'create', noteLength: 500, expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Mutating immutable userId/createdAt', path: '/users/alice/transactions/tx_1', op: 'update', mutateImmutable: true, expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'ID poisoning on subscription', path: '/users/alice/subscriptions/bad$$id!', op: 'create', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Cross-user transaction list', path: '/users/alice/transactions', op: 'list', actor: 'bob', expected: 'PERMISSION_DENIED' },
] as const;
