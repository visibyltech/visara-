import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../../src/config/firebase';
import { collection, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { VisaraColors } from '../../src/config/theme';
import { VISARA_BACKEND_URL } from '../../src/config/firebase';
import {
  startNativeMicRecording,
  stopNativeMicRecording,
  speakVisaraResponse,
  interruptVisaraSpeech,
} from '../../src/services/nativeVoice';

export default function AssistantTabScreen() {
  const router = useRouter();
  const { command: initialCommand, requestId } = useLocalSearchParams<{ command?: string; requestId?: string }>();
  const handledRequestRef = useRef<string>('');
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = VisaraColors[scheme];
  const [listening, setListening] = useState(false);
  const [input, setInput] = useState('');
  const [log, setLog] = useState<Array<{ role: string; text: string }>>([]);

  const runInstruction = async (text: string) => {
    const owner = auth.currentUser;
    if (!owner) {
      Alert.alert('Sign in required', 'Sign in to your VISARA owner account before assigning tasks.');
      return;
    }
    setLog((prev) => [...prev, { role: 'Owner', text }]);
    try {
      const res = await fetch(`${VISARA_BACKEND_URL}/api/ai/orchestrate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: text }),
      });
      const plan = (await res.json()) as {
        spokenReply?: string; agentName?: string; taskDescription?: string;
        actionType?: string; requiresApproval?: boolean; actionSummary?: string;
        draftBody?: string; error?: string;
      };
      if (!res.ok) throw new Error(plan.error || 'VISARA could not process that instruction.');

      const workspaceId = `ws_${owner.uid}`.slice(0, 128);
      const workspaceRef = doc(db, 'workspaces', workspaceId);
      const workspace = await getDoc(workspaceRef);
      if (!workspace.exists()) {
        await setDoc(workspaceRef, {
          ownerId: owner.uid,
          ownerEmail: owner.email || '',
          companyName: 'VISIBYL TECHNOLOGIES',
          assistantName: 'VISARA',
          theme: 'dark',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const status = plan.requiresApproval ? 'awaiting_approval' : 'pending';
      const taskRef = doc(collection(db, 'tasks'));
      await setDoc(taskRef, {
        ownerId: owner.uid,
        workspaceId,
        description: plan.taskDescription || text.slice(0, 1000),
        agentName: plan.agentName || 'Personal Assistant Agent',
        status,
        requiresApproval: Boolean(plan.requiresApproval),
        actionType: plan.actionType || 'none',
        actionSummary: plan.actionSummary || '',
        resultSummary: plan.draftBody || plan.spokenReply || '',
        history: [{ at: new Date().toISOString(), status, note: 'Created from VISARA mobile app.' }],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const reply = plan.spokenReply || 'Your instruction has been added to the VISARA Task Center.';
      setLog((prev) => [...prev, { role: plan.agentName || 'VISARA', text: reply }, { role: 'System', text: `Task saved to your shared workspace · ${status.replace(/_/g, ' ')}` }]);
      await speakVisaraResponse(reply);

      if (plan.requiresApproval) {
        Alert.alert(
          'Approval required',
          plan.actionSummary || 'This task needs your approval before execution.',
          [
            { text: 'Later', style: 'cancel' },
            { text: 'View task', onPress: () => router.push({ pathname: '/(tabs)/tasks', params: { taskId: taskRef.id } }) },
          ]
        );
      } else {
        Alert.alert('Task added', 'Your task is now visible in the shared VISARA Task Center.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save this task.';
      setLog((prev) => [...prev, { role: 'System', text: message }]);
      Alert.alert('VISARA error', message);
    }
  };

  useEffect(() => {
    const incoming = typeof initialCommand === 'string' ? initialCommand.trim() : '';
    const requestKey = typeof requestId === 'string' ? requestId : '';
    if (incoming && requestKey && handledRequestRef.current !== requestKey) {
      handledRequestRef.current = requestKey;
      runInstruction(incoming);
    }
  }, [initialCommand, requestId]);

  const toggleMic = async () => {
    if (!listening) {
      interruptVisaraSpeech();
      await startNativeMicRecording();
      setListening(true);
    } else {
      setListening(false);
      const transcript = await stopNativeMicRecording();
      if (transcript) await runInstruction(transcript);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <View style={[styles.voiceBar, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <TouchableOpacity
          onPress={toggleMic}
          style={[styles.micBtn, { backgroundColor: listening ? c.danger : '#2563EB' }]}
        >
          <Ionicons name={listening ? 'mic-off' : 'mic'} size={22} color="#FFFFFF" />
          <Text style={styles.btnText}>
            {listening ? 'Stop & Send Voice' : 'Hold / Tap to Speak'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={interruptVisaraSpeech}
          style={[styles.stopBtn, { borderColor: c.border }]}
        >
          <Ionicons name="volume-mute" size={18} color={c.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.chatList}>
        {log.map((m, idx) => (
          <View
            key={idx}
            style={[
              styles.bubble,
              {
                backgroundColor: m.role === 'Owner' ? '#0B1B3A' : c.surface,
                borderColor: c.border,
                alignSelf: m.role === 'Owner' ? 'flex-end' : 'flex-start',
              },
            ]}
          >
            <Text style={[styles.role, { color: m.role === 'Owner' ? '#93C5FD' : c.accent }]}>
              {m.role}
            </Text>
            <Text style={{ color: m.role === 'Owner' ? '#FFFFFF' : c.text, fontSize: 14 }}>
              {m.text}
            </Text>
          </View>
        ))}
      </ScrollView>

      <View style={[styles.composer, { backgroundColor: c.surface, borderTopColor: c.border }]}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Type fallback command..."
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.text, borderColor: c.border }]}
        />
        <TouchableOpacity
          onPress={() => {
            if (input.trim()) {
              const v = input.trim();
              setInput('');
              runInstruction(v);
            }
          }}
          style={styles.send}
        >
          <Ionicons name="send" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  voiceBar: { flexDirection: 'row', padding: 14, gap: 10, borderBottomWidth: 1 },
  micBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stopBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  chatList: { padding: 16, gap: 10 },
  bubble: { maxWidth: '85%', padding: 12, borderRadius: 16, borderWidth: 1, gap: 4 },
  role: { fontSize: 11, fontWeight: '700' },
  composer: { flexDirection: 'row', padding: 12, gap: 8, borderTopWidth: 1 },
  input: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12 },
  send: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
