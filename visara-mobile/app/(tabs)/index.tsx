import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, StyleSheet, useColorScheme, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { VisaraColors } from '../../src/config/theme';
import { MobileDrawer } from '../../src/components/MobileDrawer';

const actions = [
  { title: 'Find new leads', detail: 'Discover businesses and contacts', icon: 'people-outline', route: '/section/leads' },
  { title: 'Manage conversations', detail: 'WhatsApp and customer messages', icon: 'chatbubbles-outline', route: '/section/conversations' },
  { title: 'Work with email', detail: 'Draft and organize Gmail', icon: 'mail-outline', route: '/section/email' },
  { title: 'Plan social content', detail: 'Prepare posts and campaigns', icon: 'share-social-outline', route: '/section/social' },
] as const;

export default function HomeScreen() {
  const router = useRouter();
  const dark = useColorScheme() !== 'light';
  const c = VisaraColors[dark ? 'dark' : 'light'];
  const [command, setCommand] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const sendQuickCommand = () => {
    const instruction = command.trim();
    if (!instruction) return;
    setCommand('');
    router.push({ pathname: '/(tabs)/assistant', params: { command: instruction, requestId: String(Date.now()) } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[styles.topbar, { borderBottomColor: c.border }]}>
        <TouchableOpacity onPress={() => setDrawerOpen(true)} style={styles.iconButton} accessibilityLabel="Open navigation">
          <Ionicons name="menu" size={25} color={c.text} />
        </TouchableOpacity>
        <Text style={[styles.topTitle, { color: c.text }]}>Home</Text>
        <View style={styles.brandMark}><Text style={styles.brandMarkText}>V</Text></View>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.welcome}>
          <Text style={[styles.eyebrow, { color: c.accent }]}>YOUR PRIVATE AI WORKSPACE</Text>
          <Text style={[styles.heading, { color: c.text }]}>Good day. What can I help you with?</Text>
          <Text style={[styles.subheading, { color: c.muted }]}>Give VISARA an instruction, or open a workspace to continue your work.</Text>
        </View>

        <View style={[styles.composerCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.composerTop}>
            <Ionicons name="sparkles" size={18} color={c.accent} />
            <Text style={[styles.composerLabel, { color: c.text }]}>Message VISARA</Text>
          </View>
          <TextInput
            value={command}
            onChangeText={setCommand}
            placeholder="Ask VISARA to find leads, prepare a follow-up..."
            placeholderTextColor={c.muted}
            multiline
            textAlignVertical="top"
            style={[styles.input, { color: c.text }]}
          />
          <View style={styles.composerBottom}>
            <TouchableOpacity onPress={() => router.push('/(tabs)/assistant')} style={styles.voiceButton}>
              <Ionicons name="mic-outline" size={19} color={c.accent} />
              <Text style={[styles.voiceText, { color: c.accent }]}>Voice</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={sendQuickCommand} disabled={!command.trim()} style={[styles.sendButton, { opacity: command.trim() ? 1 : 0.45 }]}>
              <Text style={styles.sendText}>Send</Text>
              <Ionicons name="arrow-up" size={17} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: c.text }]}>Your workspaces</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/workspace')}>
            <Text style={[styles.seeAll, { color: c.accent }]}>See all</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.actionList}>
          {actions.map((item) => (
            <TouchableOpacity key={item.title} onPress={() => router.push(item.route as never)} style={[styles.actionRow, { backgroundColor: c.surface, borderColor: c.border }]}>
              <View style={[styles.actionIcon, { backgroundColor: dark ? '#13294B' : '#EFF6FF' }]}>
                <Ionicons name={item.icon as never} size={21} color={c.accent} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={[styles.actionTitle, { color: c.text }]}>{item.title}</Text>
                <Text style={[styles.actionDetail, { color: c.muted }]}>{item.detail}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={c.muted} />
            </TouchableOpacity>
          ))}
        </View>
        <View style={[styles.note, { borderColor: c.border }]}>
          <Ionicons name="shield-checkmark-outline" size={17} color={c.accent} />
          <Text style={[styles.noteText, { color: c.muted }]}>You stay in control. VISARA asks for approval before external actions.</Text>
        </View>
      </ScrollView>
      <MobileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} dark={dark} />
    </View>
  );
}
const styles = StyleSheet.create({
  topbar: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderBottomWidth: 1 },
  iconButton: { width: 42, height: 42, justifyContent: 'center' },
  topTitle: { fontSize: 17, fontWeight: '700' },
  brandMark: { width: 30, height: 30, borderRadius: 10, backgroundColor: '#155EEF', alignItems: 'center', justifyContent: 'center' },
  brandMarkText: { color: '#FFF', fontWeight: '900', fontSize: 17 },
  content: { padding: 18, paddingBottom: 34, gap: 20 },
  welcome: { gap: 8, paddingTop: 8 },
  eyebrow: { fontSize: 10, letterSpacing: 1.5, fontWeight: '800' },
  heading: { fontSize: 27, lineHeight: 34, fontWeight: '800', letterSpacing: -0.5 },
  subheading: { fontSize: 14, lineHeight: 21 },
  composerCard: { borderWidth: 1, borderRadius: 20, padding: 15, gap: 12 },
  composerTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  composerLabel: { fontSize: 14, fontWeight: '700' },
  input: { minHeight: 94, fontSize: 15, lineHeight: 22, paddingTop: 5 },
  composerBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  voiceButton: { flexDirection: 'row', gap: 7, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 8 },
  voiceText: { fontWeight: '700', fontSize: 13 },
  sendButton: { minHeight: 40, paddingHorizontal: 16, borderRadius: 13, backgroundColor: '#155EEF', flexDirection: 'row', alignItems: 'center', gap: 9 },
  sendText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  seeAll: { fontSize: 13, fontWeight: '700' },
  actionList: { gap: 9 },
  actionRow: { minHeight: 72, borderRadius: 16, borderWidth: 1, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  actionIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  actionTitle: { fontSize: 14, fontWeight: '700' },
  actionDetail: { fontSize: 12 },
  note: { flexDirection: 'row', gap: 9, alignItems: 'center', borderTopWidth: 1, paddingTop: 14 },
  noteText: { flex: 1, fontSize: 11, lineHeight: 16 },
});
