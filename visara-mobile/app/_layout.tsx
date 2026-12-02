import { Stack, useRouter, useSegments } from 'expo-router';
import { useColorScheme, ActivityIndicator, View } from 'react-native';
import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from '../src/config/firebase';
import { registerPushAndBackgroundTasks } from '../src/services/backgroundTasks';
import { VisaraColors } from '../src/config/theme';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export default function RootLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = VisaraColors[scheme];
  const [user, setUser] = useState(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    let mounted = true;
    let initialAuthResolved = false;

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser && nextUser.email?.toLowerCase() !== 'visibyl.biz@gmail.com') {
        await signOut(auth);
        if (mounted) setUser(null);
      } else if (mounted) {
        setUser(nextUser);
      }
      if (mounted && initialAuthResolved) setAuthReady(true);
    });

    // Wait for Firebase to finish restoring AsyncStorage persistence before
    // deciding whether the owner needs to see the sign-in screen.
    auth.authStateReady().then(() => {
      if (!mounted) return;
      initialAuthResolved = true;
      const restoredUser = auth.currentUser;
      if (restoredUser && restoredUser.email?.toLowerCase() !== 'visibyl.biz@gmail.com') {
        signOut(auth).finally(() => {
          if (mounted) {
            setUser(null);
            setAuthReady(true);
          }
        });
        return;
      }
      setUser(restoredUser);
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const inSignIn = segments[0] === 'sign-in';
    if (!user && !inSignIn) router.replace('/sign-in');
    if (user && inSignIn) router.replace('/(tabs)');
  }, [authReady, user, segments, router]);

  useEffect(() => {
    if (!user) return;
    registerPushAndBackgroundTasks(user.uid).catch((error) => {
      console.warn('VISARA push registration failed:', error);
    });
  }, [user?.uid]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as { screen?: string; taskId?: string };
      if (data?.screen === 'tasks') {
        router.push({ pathname: '/(tabs)/tasks', params: { taskId: data.taskId || '' } });
      }
    });
    return () => subscription.remove();
  }, [router]);

  if (!authReady) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator size="large" color={colors.accent} />
    </View>;
  }

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack initialRouteName="(tabs)" screenOptions={{
        headerStyle: { backgroundColor: colors.navy },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: colors.background },
      }}>
        <Stack.Screen name="sign-in" options={{ title: 'VISARA Sign In', headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="section/[slug]" options={{ title: 'VISARA Module' }} />
      </Stack>
    </>
  );
}
