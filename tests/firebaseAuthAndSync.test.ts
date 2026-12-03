import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CLASS_10_DEMO_STATE } from '../src/data/demoJourneys';

const firebaseMocks = vi.hoisted(() => {
  const authInstance = {
    currentUser: null as null | {
      uid: string;
      email: string;
      emailVerified: boolean;
      isAnonymous: boolean;
      tenantId: string | null;
      providerData: Array<{ providerId: string; email: string }>;
    },
  };
  return {
    authInstance,
    signInWithPopup: vi.fn(),
    signOut: vi.fn(),
    doc: vi.fn((_db: unknown, col: string, id: string) => ({ col, id })),
    getDoc: vi.fn(),
    getDocFromServer: vi.fn(),
    setDoc: vi.fn(),
    serverTimestamp: vi.fn(() => '__SERVER_TIMESTAMP__'),
  };
});

vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(() => ({ name: 'mock-app' })),
}));

vi.mock('firebase/auth', () => {
  class GoogleAuthProvider {}
  return {
    getAuth: vi.fn(() => firebaseMocks.authInstance),
    GoogleAuthProvider,
    signInWithPopup: firebaseMocks.signInWithPopup,
    signOut: firebaseMocks.signOut,
  };
});

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(() => ({ id: 'mock-db' })),
  doc: firebaseMocks.doc,
  getDoc: firebaseMocks.getDoc,
  getDocFromServer: firebaseMocks.getDocFromServer,
  setDoc: firebaseMocks.setDoc,
  serverTimestamp: firebaseMocks.serverTimestamp,
}));

import {
  handleFirestoreError,
  loadUserWorkspace,
  OperationType,
  saveUserWorkspace,
  signInWithGooglePopup,
  signOutFirebase,
  testFirestoreConnection,
} from '../src/lib/firebase';

describe('Firebase Auth & Firestore Persistence Layer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firebaseMocks.authInstance.currentUser = {
      uid: 'uid-student-1',
      email: 'ananya@example.com',
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerData: [{ providerId: 'google.com', email: 'ananya@example.com' }],
    };
  });

  it('signInWithGooglePopup returns Google user and propagates popup errors', async () => {
    const fakeUser = { uid: 'u1', displayName: 'Ananya', email: 'ananya@example.com' };
    firebaseMocks.signInWithPopup.mockResolvedValueOnce({ user: fakeUser });
    await expect(signInWithGooglePopup()).resolves.toEqual(fakeUser);

    firebaseMocks.signInWithPopup.mockRejectedValueOnce(new Error('auth/popup-closed-by-user'));
    await expect(signInWithGooglePopup()).rejects.toThrow('auth/popup-closed-by-user');
  });

  it('signOutFirebase invokes Firebase signOut cleanly', async () => {
    firebaseMocks.signOut.mockResolvedValueOnce(undefined);
    await expect(signOutFirebase()).resolves.toBeUndefined();
    expect(firebaseMocks.signOut).toHaveBeenCalledTimes(1);
  });

  it('testFirestoreConnection detects offline client vs reachable server', async () => {
    firebaseMocks.getDocFromServer.mockResolvedValueOnce({ exists: () => false });
    await expect(testFirestoreConnection()).resolves.toBe(true);

    firebaseMocks.getDocFromServer.mockRejectedValueOnce(new Error('Missing or insufficient permissions'));
    await expect(testFirestoreConnection()).resolves.toBe(true);

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    firebaseMocks.getDocFromServer.mockRejectedValueOnce(
      new Error('Failed to get document because the client is offline.')
    );
    await expect(testFirestoreConnection()).resolves.toBe(false);
    errSpy.mockRestore();
  });

  it('loadUserWorkspace loads valid state, handles missing docs, and throws structured error on failure', async () => {
    firebaseMocks.getDoc.mockResolvedValueOnce({ exists: () => false });
    await expect(loadUserWorkspace('uid-student-1')).resolves.toBeNull();

    firebaseMocks.getDoc.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ stateJson: { ...CLASS_10_DEMO_STATE, todayActions: null, agentChat: null } }),
    });
    const loaded = await loadUserWorkspace('uid-student-1');
    expect(loaded?.profileId).toBe(CLASS_10_DEMO_STATE.profileId);
    expect(loaded?.todayActions).toEqual([]);
    expect(loaded?.agentChat).toEqual([]);

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    firebaseMocks.getDoc.mockRejectedValueOnce(new Error('PERMISSION_DENIED'));
    await expect(loadUserWorkspace('uid-student-1')).rejects.toThrow(/"operationType":"get"/);
    errSpy.mockRestore();
  });

  it('saveUserWorkspace clamps metadata, creates createdAt on first save, preserves createdAt on update, and serializes errors', async () => {
    const oversizedState = {
      ...CLASS_10_DEMO_STATE,
      learningStreak: 99999,
      targetGoal: 'G'.repeat(240),
      assessment: {
        ...CLASS_10_DEMO_STATE.assessment,
        displayName: '   ',
        streamOrBranch: 'S'.repeat(200),
      },
    };

    // First write -> document does not exist yet
    firebaseMocks.getDoc.mockResolvedValueOnce({ exists: () => false });
    firebaseMocks.setDoc.mockResolvedValueOnce(undefined);
    await saveUserWorkspace('uid-student-1', oversizedState);

    const firstPayload = firebaseMocks.setDoc.mock.calls[0][1] as Record<string, unknown>;
    expect(firstPayload.ownerId).toBe('uid-student-1');
    expect(firstPayload.displayName).toBe('Student');
    expect((firstPayload.targetGoal as string).length).toBe(160);
    expect((firstPayload.streamOrBranch as string).length).toBe(120);
    expect(firstPayload.learningStreak).toBe(3650);
    expect(firstPayload.createdAt).toBe('__SERVER_TIMESTAMP__');

    // Update write -> preserves existing createdAt
    firebaseMocks.getDoc.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ createdAt: 'EXISTING_CREATED_AT' }),
    });
    firebaseMocks.setDoc.mockResolvedValueOnce(undefined);
    await saveUserWorkspace('uid-student-1', CLASS_10_DEMO_STATE);

    const updatePayload = firebaseMocks.setDoc.mock.calls[1][1] as Record<string, unknown>;
    expect(updatePayload.createdAt).toBe('EXISTING_CREATED_AT');

    // Error handling
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      handleFirestoreError(new Error('Write denied'), OperationType.WRITE, 'users/uid-student-1')
    ).toThrow(/"userId":"uid-student-1"/);
    errSpy.mockRestore();
  });
});
