import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, ActivityIndicator, useColorScheme } from 'react-native';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db } from '../../src/config/firebase';
import { VisaraColors } from '../../src/config/theme';
import { useLocalSearchParams } from 'expo-router';

interface MobileTask {
  id: string; description: string; agentName: string; status: string;
  resultSummary?: string; errorMessage?: string; createdAt?: { toDate?: () => Date };
}

export default function TasksTabScreen() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = VisaraColors[scheme];
  const { taskId } = useLocalSearchParams<{ taskId?: string }>();
  const [tasks, setTasks] = useState<MobileTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) { setLoading(false); return; }
    const q = query(collection(db, 'tasks'), where('ownerId', '==', uid));
    return onSnapshot(q, (snap) => {
      const next = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MobileTask, 'id'>) }));
      next.sort((a, b) => (b.createdAt?.toDate?.().getTime() || 0) - (a.createdAt?.toDate?.().getTime() || 0));
      setTasks(next); setLoading(false); setError('');
    }, (err) => { setError(err.message || 'Unable to sync tasks.'); setLoading(false); });
  }, [auth.currentUser?.uid]);

  const statusColor = (status: string) => status === 'completed' ? '#16A34A' : status === 'failed' ? '#DC2626' : status === 'awaiting_approval' ? '#D97706' : c.accent;
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {loading ? <ActivityIndicator style={{ marginTop: 30 }} color={c.accent} /> : null}
      {error ? <Text style={{ color: '#F87171', padding: 16 }}>{error}</Text> : null}
      <FlatList
        data={tasks} keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
        ListEmptyComponent={!loading ? <Text style={{ color: c.muted, textAlign: 'center', marginTop: 40 }}>No tasks yet. Tasks assigned from your VISARA web workspace will appear here automatically.</Text> : null}
        renderItem={({ item }) => (
          <View style={{ padding: 16, borderRadius: 16, borderWidth: 1, gap: 7, backgroundColor: c.surface, borderColor: item.id === taskId ? c.accent : c.border }}>
            <Text style={{ color: c.text, fontSize: 14, fontWeight: '700' }}>{item.description}</Text>
            <Text style={{ color: statusColor(item.status), fontSize: 12, fontWeight: '800' }}>{item.status.replace(/_/g, ' ').toUpperCase()}</Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>{item.agentName}</Text>
            {item.resultSummary ? <Text style={{ color: c.text, fontSize: 13, lineHeight: 19 }}>{item.resultSummary}</Text> : null}
            {item.errorMessage ? <Text style={{ color: '#F87171', fontSize: 13 }}>{item.errorMessage}</Text> : null}
            {item.id === taskId ? <Text style={{ color: c.accent, fontSize: 11, fontWeight: '700' }}>Opened from notification</Text> : null}
          </View>
        )}
      />
    </View>
  );
}
