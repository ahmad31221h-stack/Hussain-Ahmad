import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, signInWithPopup } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import rawFirebaseConfig from '../../firebase-applet-config.json';

const fileCfg = rawFirebaseConfig as {
  apiKey?: string;
  authDomain?: string;
  databaseURL?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
};

const env = import.meta.env as Record<string, string | undefined>;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY?.trim() || fileCfg.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || fileCfg.authDomain,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL?.trim() || fileCfg.databaseURL,
  projectId: env.VITE_FIREBASE_PROJECT_ID?.trim() || fileCfg.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || fileCfg.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || fileCfg.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID?.trim() || fileCfg.appId,
};

const app = initializeApp(firebaseConfig);
const rawDatabaseId = (
  env.VITE_FIREBASE_FIRESTORE_DATABASE_ID ?? fileCfg.firestoreDatabaseId
)?.trim();
const databaseId =
  rawDatabaseId && rawDatabaseId !== '(default)' ? rawDatabaseId : undefined;

function createDb() {
  const settings = {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  };
  try {
    return databaseId
      ? initializeFirestore(app, settings, databaseId)
      : initializeFirestore(app, settings);
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}
export const db = createDb();
export const auth = getAuth(app);

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    return await signInWithPopup(auth, provider);
  } catch (err: unknown) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      throw new Error(
        `Domain "${host}" is not authorized in Firebase Console → Authentication → Settings → Authorized domains.`
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('Sign-in popup was blocked by your browser. Please allow popups and try again.');
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Google sign-in was cancelled.');
    }
    throw err;
  }
}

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
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function parseFriendlyError(err: unknown): string {
  if (!(err instanceof Error)) return 'An unexpected error occurred.';
  try {
    const parsed = JSON.parse(err.message) as FirestoreErrorInfo;
    if (parsed.error.includes('Quota exceeded')) {
      return 'Daily database quota exceeded. Quota resets at midnight Pacific time.';
    }
    if (parsed.error.includes('permission') || parsed.error.includes('Missing or insufficient')) {
      return `Permission denied (${parsed.operationType} on ${parsed.path ?? 'resource'}). Verify your signed-in account role.`;
    }
    return parsed.error;
  } catch {
    return err.message;
  }
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();
