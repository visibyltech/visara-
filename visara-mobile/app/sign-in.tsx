import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View, Text, TouchableOpacity, StyleSheet, useColorScheme } from 'react-native';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { Ionicons } from '@expo/vector-icons';
import { auth } from '../src/config/firebase';
import { VisaraColors } from '../src/config/theme';
import firebaseConfig from '../../firebase-applet-config.json';

WebBrowser.maybeCompleteAuthSession();

export default function SignInScreen() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = VisaraColors[scheme];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: firebaseConfig.oAuthClientId,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    scopes: ['openid', 'profile', 'email'],
  });

  useEffect(() => {
    const signIn = async () => {
      if (response?.type !== 'success') return;
      const idToken = response.authentication?.idToken || response.params?.id_token;
      if (!idToken) {
        setError('Google did not return an ID token. Check the Google OAuth client IDs configured for this app.');
        return;
      }
      setBusy(true);
      setError('');
      try {
        await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      } finally {
        setBusy(false);
      }
    };
    signIn().catch((err) => setError(err instanceof Error ? err.message : 'Google sign-in failed.'));
  }, [response]);

  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={styles.brand}>
          <Ionicons name="sparkles" size={30} color="#60A5FA" />
          <Text style={styles.brandText}>VISARA</Text>
        </View>
        <Text style={[styles.title, { color: c.text }]}>Your AI employee, on your phone.</Text>
        <Text style={[styles.copy, { color: c.muted }]}>
          Sign in with the same authorized Google account you use for the VISARA web workspace. Your tasks and workspace data will sync through Firebase.
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <TouchableOpacity
          disabled={!request || busy}
          onPress={() => promptAsync()}
          style={[styles.button, (!request || busy) && { opacity: 0.6 }]}
        >
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="logo-google" size={19} color="#FFFFFF" />}
          <Text style={styles.buttonText}>{busy ? 'Signing in…' : 'Continue with Google'}</Text>
        </TouchableOpacity>
        <Text style={[styles.foot, { color: c.muted }]}>Private owner access · VISIBYL TECHNOLOGIES</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 22 },
  card: { borderRadius: 24, borderWidth: 1, padding: 22, gap: 16 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandText: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', letterSpacing: 1 },
  title: { fontSize: 25, fontWeight: '800', lineHeight: 32 },
  copy: { fontSize: 14, lineHeight: 21 },
  error: { color: '#F87171', fontSize: 12, lineHeight: 18 },
  button: { minHeight: 52, borderRadius: 14, backgroundColor: '#2563EB', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  foot: { textAlign: 'center', fontSize: 11 },
});
