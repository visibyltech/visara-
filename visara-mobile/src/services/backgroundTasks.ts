import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import * as BackgroundFetch from 'expo-background-fetch';
import { VISARA_BACKEND_URL } from '../config/firebase';

export const VISARA_BACKGROUND_SYNC_TASK = 'VISARA_BACKGROUND_SYNC_TASK';

TaskManager.defineTask(VISARA_BACKGROUND_SYNC_TASK, async () => {
  try {
    const res = await fetch(`${VISARA_BACKEND_URL}/api/integrations/status`);
    if (res.ok) {
      return BackgroundFetch.BackgroundFetchResult.NewData;
    }
    return BackgroundFetch.BackgroundFetchResult.NoData;
  } catch {
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export async function registerPushAndBackgroundTasks(): Promise<string | null> {
  await BackgroundFetch.registerTaskAsync(VISARA_BACKGROUND_SYNC_TASK, {
    minimumInterval: 15 * 60,
    stopOnTerminate: false,
    startOnBoot: true,
  }).catch(() => {});

  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return null;

  const tokenData = await Notifications.getExpoPushTokenAsync().catch(() => null);
  return tokenData?.data || null;
}
