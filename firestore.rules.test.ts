/**
 * Adversarial Security Rules Specification Tests ("Dirty Dozen")
 * Verifies that all 12 invalid payloads are rejected by firestore.rules.
 */

export const dirtyDozenCases = [
  { id: 1, name: 'Unauthenticated GET on /users/user_1', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user GET by user_2 on /users/user_1', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Collection LIST query on /users', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Cross-user CREATE with spoofed ownerId', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Unverified email CREATE', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow field isAdmin injected on CREATE', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Forged client createdAt timestamp on CREATE', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Oversized displayName (>100 chars) on CREATE', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Malformed path ID invalid$id! on CREATE', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Mutating immutable ownerId/createdAt on UPDATE', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Shadow field verifiedStatus injected on UPDATE', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Invalid educationLevel enum on UPDATE', expected: 'PERMISSION_DENIED' }
];
