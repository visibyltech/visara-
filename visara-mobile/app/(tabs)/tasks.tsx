import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import { collection, onSnapshot, query, where, updateDoc, doc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../src/config/firebase';
import { VisaraColors } from '../../src/config/theme';

interface MobileTask {
  id: string;
  description: string;
  agentName: string;
  status: string;
}

export default function TasksTabScreen() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = VisaraColors[scheme];
  const [tasks, setTasks] = useState<MobileTask[]>([]);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const q = query(collection(db, 'tasks'), where('ownerId', '==', uid));
    return onSnapshot(q, (snap) => {
      setTasks(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MobileTask, 'id'>) }))
      );
    });
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        ListEmptyComponent={
          <Text style={{ color: c.muted, textAlign: 'center', marginTop: 40 }}>
            Sign in with your owner account to sync Firestore tasks.
          </Text>
        }
        renderItem={({ item }) => (
          <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.title, { color: c.text }]}>{item.description}</Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>
              {item.agentName} · {item.status}
            </Text>
            {item.status === 'awaiting_approval' && (
              <TouchableOpacity
                onPress={() =>
                  updateDoc(doc(db, 'tasks', item.id), {
                    status: 'completed',
                    updatedAt: serverTimestamp(),
                  })
                }
                style={styles.approveBtn}
              >
                <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 12 }}>Approve</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 6 },
  title: { fontSize: 14, fontWeight: '700' },
  approveBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#2563EB',
  },
});
