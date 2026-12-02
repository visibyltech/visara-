import React from 'react';
import { View, Text, StyleSheet, useColorScheme, TouchableOpacity } from 'react-native';
import { signOut } from 'firebase/auth';
import { auth } from '../../src/config/firebase';
import { VisaraColors } from '../../src/config/theme';

export default function SettingsTabScreen() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = VisaraColors[scheme];
  const user = auth.currentUser;
  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={[styles.title, { color: c.text }]}>VISARA Mobile Settings</Text>
        <Text style={{ color: c.muted, fontSize: 13 }}>Signed in as</Text>
        <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{user?.email || 'Not signed in'}</Text>
        <Text style={{ color: c.muted, fontSize: 13, lineHeight: 20 }}>
          Tasks and workspace records sync live with the same Firebase account used by the VISARA web workspace. Push notifications require permission and configured Expo/FCM credentials.
        </Text>
        <TouchableOpacity onPress={() => signOut(auth)} style={styles.signOut}>
          <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Sign out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 10 },
  title: { fontSize: 18, fontWeight: '800' },
  signOut: { marginTop: 8, minHeight: 46, borderRadius: 12, backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center' },
});
