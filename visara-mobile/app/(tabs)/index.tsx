import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, StyleSheet, useColorScheme, Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { VisaraColors } from '../../src/config/theme';
import { MobileDrawer } from '../../src/components/MobileDrawer';

const suggestions = [
  { label: 'Find new leads', prompt: 'Find 15 potential customers for my business', icon: 'people-outline' },
  { label: 'Organise my tasks', prompt: 'Review my pending tasks and organise what I should do next', icon: 'checkbox-outline' },
  { label: 'Write a message', prompt: 'Help me draft a professional customer follow-up message', icon: 'chatbubble-ellipses-outline' },
  { label: 'Plan social content', prompt: 'Create a simple social media content plan for this week', icon: 'share-social-outline' },
] as const;

export default function HomeScreen() {
  const router = useRouter();
  const dark = useColorScheme() !== 'light';
  const c = VisaraColors[dark ? 'dark' : 'light'];
  const [command, setCommand] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const sendCommand = (value = command) => {
    const instruction = value.trim();
    if (!instruction) return;
    setCommand('');
    Keyboard.dismiss();
    router.push({ pathname: '/(tabs)/assistant', params: { command: instruction, requestId: String(Date.now()) } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[styles.topbar, { borderBottomColor: c.border, backgroundColor: c.surface }]}>
        <TouchableOpacity onPress={() => setDrawerOpen(true)} style={styles.iconButton} accessibilityLabel="Open navigation">
          <Ionicons name="menu" size={24} color={c.text} />
        </TouchableOpacity>
        <View style={styles.brand}>
          <View style={styles.brandIcon}><Ionicons name="sparkles" size={16} color="#FFFFFF" /></View>
          <Text style={[styles.brandName, { color: c.text }]}>VISARA</Text>
        </View>
        <TouchableOpacity onPress={() => router.push('/(tabs)/settings')} style={styles.iconButton} accessibilityLabel="Settings">
          <Ionicons name="settings-outline" size={21} color={c.muted} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.greeting}>
          <Text style={[styles.kicker, { color: c.accent }]}>YOUR PERSONAL AI WORKSPACE</Text>
          <Text style={[styles.heading, { color: c.text }]}>Good day. What can I help you with?</Text>
          <Text style={[styles.description, { color: c.muted }]}>Ask VISARA to think, plan and help you get work done.</Text>
        </View>

        <View style={[styles.composer, { backgroundColor: c.surface, borderColor: c.border }]}>
          <TextInput
            value={command}
            onChangeText={setCommand}
            placeholder="Message VISARA"
            placeholderTextColor={c.muted}
            multiline
            textAlignVertical="top"
            style={[styles.input, { color: c.text }]}
          />
          <View style={styles.composerFooter}>
            <TouchableOpacity onPress={() => router.push('/(tabs)/assistant')} style={styles.toolButton}>
              <Ionicons name="mic-outline" size={19} color={c.muted} />
              <Text style={[styles.toolLabel, { color: c.muted }]}>Voice</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => sendCommand()} disabled={!command.trim()} style={[styles.sendButton, { opacity: command.trim() ? 1 : 0.4 }]}>
              <Ionicons name="arrow-up" size={19} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: c.text }]}>Explore VISARA</Text>
          <Text style={[styles.sectionCaption, { color: c.muted }]}>Start with a task</Text>
        </View>
        <View style={styles.suggestionGrid}>
          {suggestions.map((item) => (
            <TouchableOpacity key={item.label} onPress={() => sendCommand(item.prompt)} style={[styles.suggestionCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              <View style={[styles.suggestionIcon, { backgroundColor: dark ? '#172B4D' : '#EFF6FF' }]}>
                <Ionicons name={item.icon as never} size={20} color={c.accent} />
              </View>
              <Text style={[styles.suggestionTitle, { color: c.text }]}>{item.label}</Text>
              <Ionicons name="arrow-up-outline" size={16} color={c.muted} style={{ transform: [{ rotate: '45deg' }] }} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.sectionHeading}>
          <Text style={[styles.sectionTitle, { color: c.text }]}>Your workspace</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/workspace')}>
            <Text style={[styles.seeAll, { color: c.accent }]}>View all</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.workspaceRow, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={[styles.workspaceIcon, { backgroundColor: dark ? '#172B4D' : '#EFF6FF' }]}>
            <Ionicons name="grid-outline" size={21} color={c.accent} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={[styles.workspaceTitle, { color: c.text }]}>Business tools</Text>
            <Text style={[styles.workspaceDescription, { color: c.muted }]}>Leads, conversations, email and campaigns</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.muted} />
        </View>
        <Text style={[styles.privacyNote, { color: c.muted }]}>You stay in control. VISARA asks for approval before external actions.</Text>
      </ScrollView>
      <MobileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} dark={dark} />
    </View>
  );
}

const styles = StyleSheet.create({
  topbar: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, borderBottomWidth: 1 },
  iconButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandIcon: { width: 27, height: 27, borderRadius: 9, backgroundColor: '#155EEF', alignItems: 'center', justifyContent: 'center' },
  brandName: { fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  content: { paddingHorizontal: 18, paddingTop: 28, paddingBottom: 36, gap: 22 },
  greeting: { gap: 8 },
  kicker: { fontSize: 10, fontWeight: '800', letterSpacing: 1.3 },
  heading: { fontSize: 27, lineHeight: 34, fontWeight: '800', letterSpacing: -0.6 },
  description: { fontSize: 14, lineHeight: 21 },
  composer: { borderWidth: 1, borderRadius: 20, padding: 14, minHeight: 132, gap: 10 },
  input: { minHeight: 66, fontSize: 15, lineHeight: 22, paddingTop: 3 },
  composerFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toolButton: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 5 },
  toolLabel: { fontSize: 13, fontWeight: '600' },
  sendButton: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#155EEF', alignItems: 'center', justifyContent: 'center' },
  sectionHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: -10 },
  sectionTitle: { fontSize: 17, fontWeight: '800' },
  sectionCaption: { fontSize: 11 },
  suggestionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  suggestionCard: { width: '48%', minHeight: 112, borderWidth: 1, borderRadius: 17, padding: 12, justifyContent: 'space-between' },
  suggestionIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  suggestionTitle: { fontSize: 13, fontWeight: '700' },
  seeAll: { fontSize: 12, fontWeight: '700' },
  workspaceRow: { minHeight: 70, borderWidth: 1, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  workspaceIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  workspaceTitle: { fontSize: 14, fontWeight: '700' },
  workspaceDescription: { fontSize: 11 },
  privacyNote: { textAlign: 'center', fontSize: 11, lineHeight: 16, paddingHorizontal: 12 },
});
