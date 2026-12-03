import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { StudentWorkspaceState } from '../types/career';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client appears offline).');
      return false;
    }
    // Permission denied on default-deny test doc confirms server reachability
    return true;
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export async function loadUserWorkspace(uid: string): Promise<StudentWorkspaceState | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (data && typeof data.stateJson === 'object' && data.stateJson !== null) {
      const loaded = data.stateJson as StudentWorkspaceState;
      return {
        ...loaded,
        todayActions: Array.isArray(loaded.todayActions) ? loaded.todayActions : [],
        agentChat: Array.isArray(loaded.agentChat) ? loaded.agentChat : [],
      };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserWorkspace(
  uid: string,
  state: StudentWorkspaceState
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const existingSnap = await getDoc(doc(db, 'users', uid));
    const safeName = (state.assessment.displayName || 'Student').trim().slice(0, 100) || 'Student';
    const safeStream = (state.assessment.streamOrBranch || 'Undecided').trim().slice(0, 120);
    const safeGoal = (state.targetGoal || 'Exploring Pathways').trim().slice(0, 160);
    const safeStreak = Math.max(0, Math.min(3650, Math.round(state.learningStreak || 0)));

    const basePayload = {
      ownerId: uid,
      displayName: safeName,
      educationLevel: state.assessment.educationLevel,
      streamOrBranch: safeStream,
      targetGoal: safeGoal,
      learningStreak: safeStreak,
      onboardingComplete: Boolean(state.onboardingComplete),
      stateJson: {
        profileId: state.profileId,
        journeyType: state.journeyType,
        onboardingComplete: state.onboardingComplete,
        targetGoal: safeGoal,
        learningStreak: safeStreak,
        avatarUrl: state.avatarUrl,
        assessment: state.assessment,
        careerRecommendations: state.careerRecommendations.slice(0, 10),
        selectedCareerId: state.selectedCareerId,
        roadmap: state.roadmap.slice(0, 20),
        learningStudio: state.learningStudio,
        projects: state.projects.slice(0, 15),
        trackedOpportunities: state.trackedOpportunities.slice(0, 50),
        todayActions: state.todayActions.slice(0, 5),
        agentPlan: state.agentPlan,
        agentChat: state.agentChat.slice(-20),
        lastAiSyncAt: state.lastAiSyncAt,
      },
      updatedAt: serverTimestamp(),
    };

    if (!existingSnap.exists()) {
      await setDoc(doc(db, 'users', uid), {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        doc(db, 'users', uid),
        {
          ...basePayload,
          createdAt: existingSnap.data().createdAt,
        },
        { merge: false }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
