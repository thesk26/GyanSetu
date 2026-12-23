import {getApps, initializeApp} from 'firebase/app';
import {getAuth, sendPasswordResetEmail, signInWithEmailAndPassword, signOut} from 'firebase/auth';
import {getStorage} from 'firebase/storage';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const configured = Boolean(config.apiKey && config.authDomain && config.projectId && config.storageBucket && config.appId);
const app = configured ? (getApps()[0] || initializeApp(config)) : null;
const auth = app ? getAuth(app) : null;
const storage = app ? getStorage(app) : null;

export async function adminSignIn(email, password) {
  if (!auth) throw new Error('Firebase Web configuration is missing.');
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user.getIdToken(true);
}

export async function adminPasswordReset(email) {
  if (!auth) throw new Error('Firebase Web configuration is missing.');
  await sendPasswordResetEmail(auth, email);
}

export async function adminFirebaseSignOut() {
  if (auth) await signOut(auth);
}

export async function getBrowserMessaging() {
  if (!app || !('serviceWorker' in navigator) || !('Notification' in window)) return null;
  if (!import.meta.env.VITE_FIREBASE_VAPID_KEY) return null;
  const {getMessaging, getToken, isSupported, onMessage} = await import('firebase/messaging');
  if (!(await isSupported())) return null;
  const messaging = getMessaging(app);
  await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  const registration = await navigator.serviceWorker.ready;
  const token = await getToken(messaging, {vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY, serviceWorkerRegistration: registration});
  return {messaging, token, onMessage};
}

export function getFirebaseStorage() {
  return storage;
}

export function isFirebaseConfigured() {
  return configured;
}

export function getFirebaseConfigStatus() {
  return {
    configured,
    missing: Object.entries({
      VITE_FIREBASE_API_KEY: config.apiKey,
      VITE_FIREBASE_AUTH_DOMAIN: config.authDomain,
      VITE_FIREBASE_PROJECT_ID: config.projectId,
      VITE_FIREBASE_STORAGE_BUCKET: config.storageBucket,
      VITE_FIREBASE_APP_ID: config.appId,
    }).filter(([, value]) => !value).map(([key]) => key),
  };
}
