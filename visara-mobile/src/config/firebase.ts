import { initializeApp, getApps } from 'firebase/app';
import { getAuth, initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../../firebase-applet-config.json';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = (() => {
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    return getAuth(app);
  }
})();
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export const VISARA_BACKEND_URL =
  process.env.EXPO_PUBLIC_VISARA_BACKEND_URL ||
  'https://ais-dev-lncwu4c2pajfkqklgi5oi5-433014945452.europe-west2.run.app';
