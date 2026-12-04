import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

const isConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

let app = null;
let auth = null;
let db = null;
let initError = null;

if (isConfigured) {
  try {
    app = getApps().length ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (err) {
    initError = err;
    app = null;
    auth = null;
    db = null;
  }
}

const listeners = new Set();

const state = {
  configured: isConfigured && !initError,
  ready: false,
  online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  uid: null,
  authFailed: !isConfigured || Boolean(initError),
};

function notify() {
  const snapshot = getFirebaseState();
  for (const listener of listeners) {
    listener(snapshot);
  }
}

export function getFirebaseState() {
  const offline = !state.configured || !state.online || state.authFailed || !state.uid;
  return {
    ...state,
    offline,
  };
}

export function subscribeFirebaseState(listener) {
  listeners.add(listener);
  listener(getFirebaseState());
  return () => listeners.delete(listener);
}

export function getDb() {
  if (!state.configured || !state.online || state.authFailed || !state.uid) {
    return null;
  }
  return db;
}

export function getCurrentUid() {
  return state.uid;
}

let authInitPromise = null;

export function initFirebaseAuth() {
  if (authInitPromise) return authInitPromise;

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      state.online = true;
      notify();
      if (state.configured && !state.uid && auth) {
        signInAnonymously(auth).catch(() => {});
      }
    });
    window.addEventListener('offline', () => {
      state.online = false;
      notify();
    });
  }

  if (!state.configured || !auth) {
    state.ready = true;
    state.authFailed = true;
    notify();
    authInitPromise = Promise.resolve(null);
    return authInitPromise;
  }

  authInitPromise = new Promise((resolve) => {
    let resolved = false;
    const finish = (uid) => {
      if (!resolved) {
        resolved = true;
        resolve(uid);
      }
    };

    try {
      onAuthStateChanged(
        auth,
        (user) => {
          if (user) {
            state.uid = user.uid;
            state.authFailed = false;
            state.ready = true;
            notify();
            finish(user.uid);
          }
        },
        () => {
          state.authFailed = true;
          state.ready = true;
          notify();
          finish(null);
        }
      );

      if (!auth.currentUser) {
        signInAnonymously(auth).catch(() => {
          state.authFailed = true;
          state.ready = true;
          notify();
          finish(null);
        });
      }
    } catch {
      state.authFailed = true;
      state.ready = true;
      notify();
      finish(null);
    }
  });

  return authInitPromise;
}
