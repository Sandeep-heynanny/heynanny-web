import { cert, getApps, initializeApp, applicationDefault, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";

/**
 * Firebase Admin SDK (server only). On Firebase App Hosting it uses the
 * backend's own service account automatically. Locally, either run
 * `gcloud auth application-default login`, or set FIREBASE_SERVICE_ACCOUNT
 * in .env.local to the JSON of a service-account key (one line).
 */
function adminApp(): App {
  if (getApps().length) return getApps()[0]!;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const json = process.env.FIREBASE_SERVICE_ACCOUNT;
  return initializeApp({
    projectId,
    credential: json ? cert(JSON.parse(json)) : applicationDefault(),
    // Local dev with your own gcloud login: custom tokens (app OTP sign-in) are
    // signed as this service account via IAM, so no key file is needed. Your
    // account needs "Service Account Token Creator" on it. Unset on App Hosting.
    serviceAccountId: process.env.FIREBASE_SERVICE_ACCOUNT_ID || undefined,
  });
}

export const adminDb = () => getFirestore(adminApp());
export const adminAuth = () => getAuth(adminApp());

/** The project's Storage bucket (signed agreements live under agreements/<caseId>/). */
export const adminBucket = () => getStorage(adminApp()).bucket(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET);
