import { Stack } from 'expo-router';
import { useColorScheme } from 'react-native';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { registerPushAndBackgroundTasks } from '../src/services/backgroundTasks';
import { VisaraColors } from '../src/config/theme';

export default function RootLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const colors = VisaraColors[scheme];

  useEffect(() => {
    registerPushAndBackgroundTasks().catch(() => {});
  }, []);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.navy },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="section/[slug]" options={{ title: 'VISARA Module' }} />
      </Stack>
    </>
  );
}
