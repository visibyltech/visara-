import React from 'react';
import { View, Text, StyleSheet, useColorScheme } from 'react-native';
import { VisaraColors } from '../../src/config/theme';

export default function SettingsTabScreen() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = VisaraColors[scheme];

  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={[styles.title, { color: c.text }]}>VISARA Mobile Settings</Text>
        <Text style={{ color: c.muted, fontSize: 13 }}>
          VISIBYL TECHNOLOGIES · Knowledge Base, Payment Accounts, Owner Security, and EAS Build Configuration.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 8 },
  title: { fontSize: 16, fontWeight: '700' },
});
