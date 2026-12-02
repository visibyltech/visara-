import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, Alert, StyleSheet, useColorScheme, KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { auth, db, VISARA_BACKEND_URL } from '../../src/config/firebase';
import { collection, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { VisaraColors } from '../../src/config/theme';
import { MobileDrawer } from '../../src/components/MobileDrawer';
import { startNativeMicRecording, stopNativeMicRecording, speakVisaraResponse, interruptVisaraSpeech } from '../../src/services/nativeVoice';

type Message = { role: string; text: string };
export default function AssistantTabScreen() {
  const router = useRouter();
  const { command: initialCommand, requestId } = useLocalSearchParams<{ command?: string; requestId?: string }>();
  const handledRequestRef = useRef<string>('');
  const scrollRef = useRef<ScrollView>(null);
  const dark = useColorScheme() !== 'light';
  const c = VisaraColors[dark ? 'dark' : 'light'];
  const [listening, setListening] = useState(false);
  const [input, setInput] = useState('');
  const [log, setLog] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const runInstruction = async (text: string) => {
    const owner = auth.currentUser;
    if (!owner || busy) {
      if (!owner) Alert.alert('Sign in required', 'Sign in to your VISARA owner account before assigning tasks.');
      return;
    }
    setBusy(true);
    setLog((prev) => [...prev, { role: 'You', text }]);
    try {
      const res = await fetch(`${VISARA_BACKEND_URL}/api/ai/orchestrate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ command: text }),
      });
      const plan = (await res.json()) as { spokenReply?: string; agentName?: string; taskDescription?: string; actionType?: string; requiresApproval?: boolean; actionSummary?: string; draftBody?: string; error?: string };
      if (!res.ok) throw new Error(plan.error || 'VISARA could not process that instruction.');
      const workspaceId = `ws_${owner.uid}`.slice(0, 128);
      const workspaceRef = doc(db, 'workspaces', workspaceId);
      const workspace = await getDoc(workspaceRef);
      if (!workspace.exists()) await setDoc(workspaceRef, {
        ownerId: owner.uid, ownerEmail: owner.email || '', companyName: 'VISIBYL TECHNOLOGIES',
        assistantName: 'VISARA', theme: 'dark', createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      const status = plan.requiresApproval ? 'awaiting_approval' : 'pending';
      const taskRef = doc(collection(db, 'tasks'));
      await setDoc(taskRef, {
        ownerId: owner.uid, workspaceId, description: plan.taskDescription || text.slice(0, 1000),
        agentName: plan.agentName || 'Personal Assistant Agent', status, requiresApproval: Boolean(plan.requiresApproval),
        actionType: plan.actionType || 'none', actionSummary: plan.actionSummary || '',
        resultSummary: plan.draftBody || plan.spokenReply || '',
        history: [{ at: new Date().toISOString(), status, note: 'Created from VISARA mobile app.' }],
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      const reply = plan.spokenReply || 'Your instruction has been added to the VISARA Task Center.';
      setLog((prev) => [...prev, { role: plan.agentName || 'VISARA', text: reply }, { role: 'VISARA', text: `Task saved · ${status.replace(/_/g, ' ')}` }]);
      await speakVisaraResponse(reply);
      if (plan.requiresApproval) Alert.alert('Approval required', plan.actionSummary || 'This task needs your approval before execution.', [
        { text: 'Later', style: 'cancel' },
        { text: 'View task', onPress: () => router.push({ pathname: '/(tabs)/tasks', params: { taskId: taskRef.id } }) },
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save this task.';
      setLog((prev) => [...prev, { role: 'VISARA', text: message }]);
      Alert.alert('VISARA error', message);
    } finally { setBusy(false); }
  };

  useEffect(() => {
    const incoming = typeof initialCommand === 'string' ? initialCommand.trim() : '';
    const requestKey = typeof requestId === 'string' ? requestId : '';
    if (incoming && requestKey && handledRequestRef.current !== requestKey) {
      handledRequestRef.current = requestKey;
      runInstruction(incoming);
    }
  }, [initialCommand, requestId]);

  const submit = () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    runInstruction(text);
  };
  const toggleMic = async () => {
    try {
      if (!listening) { interruptVisaraSpeech(); await startNativeMicRecording(); setListening(true); }
      else { setListening(false); const transcript = await stopNativeMicRecording(); if (transcript) runInstruction(transcript); }
    } catch (error) { Alert.alert('Microphone unavailable', error instanceof Error ? error.message : 'Please check microphone permission.'); setListening(false); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[styles.topbar, { borderBottomColor: c.border }]}>
        <TouchableOpacity onPress={() => setDrawerOpen(true)} style={styles.menuButton}><Ionicons name="menu" size={25} color={c.text} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.topTitle, { color: c.text }]}>VISARA</Text>
          <Text style={[styles.topSub, { color: c.muted }]}>Personal AI assistant</Text>
        </View>
        <TouchableOpacity onPress={interruptVisaraSpeech} style={styles.menuButton}><Ionicons name="volume-mute-outline" size={21} color={c.muted} /></TouchableOpacity>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={8}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.chatList} keyboardShouldPersistTaps="handled" onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}>
          {log.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.sparkIcon}><Ionicons name="sparkles" size={25} color="#FFFFFF" /></View>
              <Text style={[styles.emptyTitle, { color: c.text }]}>How can I help?</Text>
              <Text style={[styles.emptySub, { color: c.muted }]}>Ask VISARA to handle a task, research a lead, prepare a message or organize your work.</Text>
              <View style={styles.suggestions}>
                {['Find 10 businesses near me', 'Prepare a customer follow-up', 'Summarize my pending tasks'].map((suggestion) => (
                  <TouchableOpacity key={suggestion} onPress={() => setInput(suggestion)} style={[styles.suggestion, { backgroundColor: c.surface, borderColor: c.border }]}>
                    <Text style={[styles.suggestionText, { color: c.text }]}>{suggestion}</Text>
                    <Ionicons name="arrow-up-outline" size={17} color={c.accent} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : log.map((m, idx) => {
            const mine = m.role === 'You';
            return (
              <View key={idx} style={[styles.messageRow, { justifyContent: mine ? 'flex-end' : 'flex-start' }]}>
                {!mine ? <View style={styles.avatar}><Text style={styles.avatarText}>V</Text></View> : null}
                <View style={[styles.bubble, { backgroundColor: mine ? '#155EEF' : c.surface, borderColor: mine ? '#155EEF' : c.border, maxWidth: '86%' }]}>
                  {!mine ? <Text style={[styles.role, { color: c.accent }]}>{m.role}</Text> : null}
                  <Text style={{ color: '#FFFFFF', fontSize: 15, lineHeight: 22 }}>{m.text}</Text>
                </View>
              </View>
            );
          })}
          {busy ? <View style={styles.typing}><View style={styles.avatar}><Text style={styles.avatarText}>V</Text></View><Text style={{ color: c.muted, fontSize: 13 }}>VISARA is thinking…</Text></View> : null}
        </ScrollView>
        <View style={[styles.composerWrap, { borderTopColor: c.border, backgroundColor: c.background }]}>
          <View style={[styles.composer, { backgroundColor: c.surface, borderColor: c.border }]}>
            <TextInput value={input} onChangeText={setInput} placeholder="Message VISARA…" placeholderTextColor={c.muted} multiline style={[styles.input, { color: c.text }]} />
            <TouchableOpacity onPress={toggleMic} style={[styles.toolButton, listening && { backgroundColor: '#B91C1C' }]}>
              <Ionicons name={listening ? 'stop' : 'mic-outline'} size={20} color={listening ? '#FFFFFF' : c.accent} />
            </TouchableOpacity>
            <TouchableOpacity onPress={submit} disabled={!input.trim() || busy} style={[styles.sendButton, { opacity: input.trim() && !busy ? 1 : 0.4 }]}>
              <Ionicons name="arrow-up" size={19} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <Text style={[styles.disclaimer, { color: c.muted }]}>VISARA may make mistakes. Review actions before approval.</Text>
        </View>
      </KeyboardAvoidingView>
      <MobileDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} dark={dark} />
    </View>
  );
}
const styles = StyleSheet.create({
  topbar: { height: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10, borderBottomWidth: 1 },
  menuButton: { width: 40, height: 42, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },
  topSub: { fontSize: 11, marginTop: 1 },
  chatList: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 20, paddingBottom: 20, gap: 15 },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 28, gap: 13 },
  sparkIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: '#155EEF', alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  emptyTitle: { fontSize: 25, fontWeight: '800', letterSpacing: -0.4 },
  emptySub: { maxWidth: 310, textAlign: 'center', fontSize: 14, lineHeight: 21 },
  suggestions: { width: '100%', gap: 8, marginTop: 16 },
  suggestion: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  suggestionText: { fontSize: 13, fontWeight: '600' },
  messageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  avatar: { width: 28, height: 28, borderRadius: 10, backgroundColor: '#155EEF', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 },
  bubble: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 11, gap: 5 },
  role: { fontSize: 11, fontWeight: '800' },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 6 },
  composerWrap: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8, borderTopWidth: 1 },
  composer: { minHeight: 54, borderWidth: 1, borderRadius: 19, paddingLeft: 14, paddingRight: 6, paddingVertical: 5, flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  input: { flex: 1, maxHeight: 120, minHeight: 40, fontSize: 15, paddingTop: 10, paddingBottom: 8 },
  toolButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13 },
  sendButton: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#155EEF', alignItems: 'center', justifyContent: 'center' },
  disclaimer: { textAlign: 'center', fontSize: 10, marginTop: 7 },
});
