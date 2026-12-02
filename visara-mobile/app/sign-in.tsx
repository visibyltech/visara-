import React, { useState } from 'react';
import { ActivityIndicator, View, Text, TextInput, TouchableOpacity, StyleSheet, useColorScheme } from 'react-native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { Ionicons } from '@expo/vector-icons';
import { auth } from '../src/config/firebase';
import { VisaraColors } from '../src/config/theme';

const OWNER_EMAIL = 'visibyl.biz@gmail.com';

export default function SignInScreen() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = VisaraColors[scheme];
  const [email, setEmail] = useState(OWNER_EMAIL);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSignIn = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail !== OWNER_EMAIL) {
      setError('This email is not authorized for the VISARA owner workspace.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signInWithEmailAndPassword(auth, normalizedEmail, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email or password is incorrect.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={styles.brand}>
          <Ionicons name="sparkles" size={30} color="#60A5FA" />
          <Text style={styles.brandText}>VISARA</Text>
        </View>
        <Text style={[styles.title, { color: c.text }]}>Your AI employee, on your phone.</Text>
        <Text style={[styles.copy, { color: c.muted }]}>
          Sign in with your authorized email and password. Your workspace and tasks sync securely through Firebase.
        </Text>
        <Text style={[styles.label, { color: c.text }]}>Email address</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          placeholder="Email address"
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.text, borderColor: c.border }]}
        />
        <Text style={[styles.label, { color: c.text }]}>Password</Text>
        <View style={[styles.passwordRow, { borderColor: c.border }]}>
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="current-password"
            placeholder="Password"
            placeholderTextColor={c.muted}
            style={[styles.passwordInput, { color: c.text }]}
          />
          <TouchableOpacity onPress={() => setShowPassword((v) => !v)} accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
            <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={21} color={c.muted} />
          </TouchableOpacity>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <TouchableOpacity disabled={busy || !email.trim() || !password} onPress={handleSignIn} style={[styles.button, (busy || !email.trim() || !password) && { opacity: 0.6 }]}>
          {busy ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name="lock-closed-outline" size={19} color="#FFFFFF" />}
          <Text style={styles.buttonText}>{busy ? 'Signing in…' : 'Sign in securely'}</Text>
        </TouchableOpacity>
        <Text style={[styles.foot, { color: c.muted }]}>Private owner access · VISIBYL TECHNOLOGIES</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 22 },
  card: { borderRadius: 24, borderWidth: 1, padding: 22, gap: 14 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandText: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', letterSpacing: 1 },
  title: { fontSize: 25, fontWeight: '800', lineHeight: 32 },
  copy: { fontSize: 14, lineHeight: 21 },
  label: { fontSize: 13, fontWeight: '700', marginBottom: -8 },
  input: { minHeight: 50, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 15 },
  passwordRow: { minHeight: 50, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center' },
  passwordInput: { flex: 1, fontSize: 15, paddingVertical: 12 },
  error: { color: '#F87171', fontSize: 12, lineHeight: 18 },
  button: { minHeight: 52, borderRadius: 14, backgroundColor: '#2563EB', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 4 },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  foot: { textAlign: 'center', fontSize: 11 },
});
