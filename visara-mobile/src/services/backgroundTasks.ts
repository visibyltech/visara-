import * as Notifications from 'expo-notifications';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';

export async function registerPushAndBackgroundTasks(ownerId: string): Promise<string | null> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('task-updates', {
      name: 'Task updates',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#2563EB',
      sound: 'default',
    });
  }

  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted) return null;

  const projectId =
    Constants.easConfig?.projectId ||
    Constants.expoConfig?.extra?.eas?.projectId ||
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  if (!projectId) {
    console.warn('VISARA push setup: EAS project ID is not configured.');
    return null;
  }

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const tokenHash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, token);
  const deviceRef = doc(db, 'pushDevices', `${ownerId}_${tokenHash}`);
  const existingDevice = await getDoc(deviceRef);
  if (existingDevice.exists()) {
    await updateDoc(deviceRef, {
      expoPushToken: token,
      platform: Platform.OS,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(deviceRef, {
      ownerId,
      expoPushToken: token,
      platform: Platform.OS,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  return token;
}
