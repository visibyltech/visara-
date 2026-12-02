import React from 'react';
import { ScrollView, Text, TouchableOpacity, StyleSheet, useColorScheme } from 'react-native';
import { useRouter } from 'expo-router';
import { VisaraColors } from '../../src/config/theme';

const ALL_MODULES = [
  { slug: 'leads', title: 'Leads & Google Places Discovery' },
  { slug: 'conversations', title: 'WhatsApp Business Unified Inbox' },
  { slug: 'email', title: 'Gmail Management & Proposals' },
  { slug: 'social', title: 'Social Media (Facebook & Instagram)' },
  { slug: 'campaigns', title: 'Approved Outreach Campaigns' },
  { slug: 'followups', title: 'Automation & Follow-up Engine' },
  { slug: 'reports', title: 'Operational Reports' },
  { slug: 'integrations', title: 'Integrations & Credentials' },
];

export default function WorkspaceModulesScreen() {
  const router = useRouter();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = VisaraColors[scheme];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={styles.list}>
      {ALL_MODULES.map((m) => (
        <TouchableOpacity
          key={m.slug}
          onPress={() => router.push(`/section/${m.slug}`)}
          style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}
        >
          <Text style={[styles.label, { color: c.text }]}>{m.title}</Text>
          <Text style={{ color: c.accent, fontWeight: '700' }}>Open</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 10 },
  row: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: { fontSize: 14, fontWeight: '600' },
});
