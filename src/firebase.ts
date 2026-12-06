import { initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  inMemoryPersistence,
  initializeAuth,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  updateProfile,
  type Auth,
  type User as FirebaseUser,
} from "firebase/auth";
import { doc, getDocFromServer, getFirestore } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

function createResilientAuth(): Auth {
  try {
    return initializeAuth(app, {
      persistence: [
        browserLocalPersistence,
        browserSessionPersistence,
        inMemoryPersistence,
      ],
      popupRedirectResolver: browserPopupRedirectResolver,
    });
  } catch {
    return getAuth(app);
  }
}

export const auth = createResilientAuth();
export { browserPopupRedirectResolver };

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export const firebaseOAuthClientId = firebaseConfig.oAuthClientId || "";

export function isEmbeddedIframe(): boolean {
  try {
    return typeof window !== "undefined" && window.self !== window.top;
  } catch {
    return true;
  }
}

export async function signInWithGoogleIdToken(idToken: string) {
  const credential = GoogleAuthProvider.credential(idToken);
  return signInWithCredential(auth, credential);
}

export async function signInWithEmailPassword(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerWithEmailPassword(
  fullName: string,
  email: string,
  password: string
) {
  const credential = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );
  if (fullName.trim()) {
    await updateProfile(credential.user, { displayName: fullName.trim() });
  }
  await sendEmailVerification(credential.user);
  return credential;
}

export async function requestPasswordReset(email: string) {
  return sendPasswordResetEmail(auth, email.trim());
}

export async function resendAccountVerification(user: FirebaseUser) {
  return sendEmailVerification(user);
}

export function isPopupAuthError(error: unknown): boolean {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code || "")
      : "";
  return (
    code === "auth/popup-closed-by-user" ||
    code === "auth/popup-blocked" ||
    code === "auth/cancelled-popup-request" ||
    code === "auth/web-storage-unsupported"
  );
}

export function formatAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code || "")
      : "";
  const embedded = isEmbeddedIframe();

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email address or password. Please check your credentials or use Forgot Password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Switch to Sign In or use Forgot Password.";
    case "auth/weak-password":
      return "Password is too weak. Please choose a password with at least 8 characters.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many unsuccessful sign-in attempts. Please wait a moment or reset your password.";
    case "auth/popup-blocked":
      return embedded
        ? "The embedded preview browser blocked the Google sign-in popup. Use Email & Password, the Direct Google button, or open the app in a new tab."
        : "Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.";
    case "auth/popup-closed-by-user":
      return embedded
        ? "The Google sign-in popup closed before completing—embedded preview frames often block cross-origin popups. Use Email & Password, the Direct Google button, or Open App in New Tab."
        : "The Google sign-in window was closed before completing sign-in. Please try again.";
    case "auth/cancelled-popup-request":
      return "A previous sign-in window was replaced. Please complete sign-in in the active window or try again.";
    case "auth/unauthorized-domain":
      return `This domain (${typeof window !== "undefined" ? window.location.hostname : "current host"}) is not authorized in Firebase Authentication. Add it under Firebase Console > Authentication > Settings > Authorized domains.`;
    case "auth/operation-not-allowed":
      return "Email & Password login must be enabled once in Firebase Console > Authentication > Sign-in method > Email/Password. You can also sign in immediately with Google below.";
    case "auth/network-request-failed":
      return "Network error while contacting authentication services. Check your connection and try again.";
    case "auth/web-storage-unsupported":
      return "Browser storage is restricted in this embedded frame. Click Open App in New Tab below to sign in directly.";
    case "auth/user-disabled":
      return "This account has been disabled. Contact a Super Admin for assistance.";
    default:
      break;
  }

  const raw = error instanceof Error ? error.message : String(error || "");
  if (raw.startsWith("{") && raw.includes('"operationType"')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string; path?: string };
      if (parsed.error?.toLowerCase().includes("insufficient permissions")) {
        return `Signed in, but Firestore denied access to ${parsed.path || "your profile"}. Ensure your email is verified and click Retry Account Sync.`;
      }
      if (parsed.error) return parsed.error;
    } catch {
      // fall through
    }
  }
  return raw || "Authentication could not be completed. Please try again.";
}

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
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
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

testConnection();
