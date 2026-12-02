import React from 'react';
import { View, Text, StyleSheet, useColorScheme } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { VisaraColors } from '../../src/config/theme';

export default function DynamicSectionScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = VisaraColors[scheme];

  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={[styles.title, { color: c.text }]}>
          VISARA Module: {String(slug || '').toUpperCase()}
        </Text>
        <Text style={{ color: c.muted, fontSize: 13 }}>
          Connected to shared Cloud Firestore collections and VISARA backend orchestration API.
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
