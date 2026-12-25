import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  type Firestore
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { registerAuthUserGetter } from '../services/authTokenHelper';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    isSignedIn: boolean;
    emailVerified: boolean;
    isAnonymous: boolean;
  };
}

let firebaseApp: FirebaseApp | null = null;
let firebaseAuth: Auth | null = null;
let firebaseDb: Firestore | null = null;

function isUsableFirebaseConfigValue(value: unknown, placeholderPrefix: string): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed === '-') return false;
  return !trimmed.toLowerCase().startsWith(placeholderPrefix);
}

function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig &&
      isUsableFirebaseConfigValue(firebaseConfig.apiKey, 'remixed-') &&
      isUsableFirebaseConfigValue(firebaseConfig.projectId, 'remixed-')
  );
}

if (isFirebaseConfigured()) {
  firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  firebaseAuth = getAuth(firebaseApp);
  const databaseId = isUsableFirebaseConfigValue(firebaseConfig.firestoreDatabaseId, 'remixed-')
    ? firebaseConfig.firestoreDatabaseId.trim()
    : '';
  firebaseDb =
    databaseId && databaseId !== '(default)'
      ? getFirestore(firebaseApp, databaseId)
      : getFirestore(firebaseApp);
}

export const app = firebaseApp;
export const auth = firebaseAuth;
export const db = firebaseDb;
export const isCloudSyncAvailable = Boolean(firebaseApp && firebaseAuth && firebaseDb);

registerAuthUserGetter(() => firebaseAuth?.currentUser);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      isSignedIn: Boolean(auth?.currentUser),
      emailVerified: auth?.currentUser?.emailVerified ?? false,
      isAnonymous: auth?.currentUser?.isAnonymous ?? false
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    // Skip logging for other errors, as this is simply a connection test.
  }
}
