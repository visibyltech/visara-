import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  useColorScheme,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { VisaraColors } from '../../src/config/theme';
import { VISARA_BACKEND_URL } from '../../src/config/firebase';

export default function HomeScreen() {
  const router = useRouter();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = VisaraColors[scheme];
  const [command, setCommand] = useState('');
  const [reply, setReply] = useState<string | null>(null);

  const sendQuickCommand = async () => {
    if (!command.trim()) return;
    try {
      const res = await fetch(`${VISARA_BACKEND_URL}/api/ai/orchestrate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: command.trim() }),
      });
      const data = (await res.json()) as { spokenReply?: string; agentName?: string };
      setReply(`${data.agentName || 'VISARA'}: ${data.spokenReply || 'Instruction queued.'}`);
      setCommand('');
    } catch {
      setReply('Unable to reach VISARA server. Verify EXPO_PUBLIC_VISARA_BACKEND_URL.');
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={styles.container}>
      <View style={[styles.hero, { backgroundColor: c.navy }]}>
        <View style={styles.brandRow}>
          <Image
            source={require('../../assets/visara-logo.png')}
            style={styles.logo}
          />
          <View>
            <Text style={styles.brandTitle}>VISARA</Text>
            <Text style={styles.brandSub}>VISIBYL TECHNOLOGIES · Personal AI Employee</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => router.push('/assistant')}
          style={[styles.micHeroBtn, { backgroundColor: '#2563EB' }]}
        >
          <Ionicons name="mic" size={40} color="#FFFFFF" />
          <Text style={styles.micHeroText}>Tap to Speak with VISARA</Text>
        </TouchableOpacity>

        <View style={styles.inputRow}>
          <TextInput
            value={command}
            onChangeText={setCommand}
            placeholder="Type an instruction for VISARA..."
            placeholderTextColor="#94A3B8"
            style={styles.textInput}
          />
          <TouchableOpacity onPress={sendQuickCommand} style={styles.sendBtn}>
            <Ionicons name="send" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {reply && <Text style={styles.replyText}>{reply}</Text>}
      </View>

      <Text style={[styles.sectionTitle, { color: c.text }]}>Quick Operations</Text>
      <View style={styles.grid}>
        {[
          { label: 'Leads', slug: 'leads', icon: 'people' },
          { label: 'WhatsApp', slug: 'conversations', icon: 'chatbubbles' },
          { label: 'Email', slug: 'email', icon: 'mail' },
          { label: 'Social Media', slug: 'social', icon: 'share-social' },
        ].map((item) => (
          <TouchableOpacity
            key={item.slug}
            onPress={() => router.push(`/section/${item.slug}`)}
            style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={22} color={c.accent} />
            <Text style={[styles.cardTitle, { color: c.text }]}>{item.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  hero: { borderRadius: 24, padding: 20, gap: 16 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 48, height: 48, borderRadius: 12 },
  brandTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  brandSub: { color: '#93C5FD', fontSize: 12 },
  micHeroBtn: {
    alignSelf: 'center',
    width: 148,
    height: 148,
    borderRadius: 74,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  micHeroText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  inputRow: { flexDirection: 'row', gap: 8 },
  textInput: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    color: '#FFFFFF',
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  replyText: { color: '#E0F2FE', fontSize: 13, lineHeight: 19 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: {
    width: '48%',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 8,
  },
  cardTitle: { fontSize: 14, fontWeight: '700' },
});
