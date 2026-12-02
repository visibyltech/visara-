import React from 'react';
import { Modal, View, Text, TouchableOpacity, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { VisaraColors } from '../config/theme';

const items = [
  { label: 'Home', route: '/(tabs)', icon: 'home-outline' },
  { label: 'AI Assistant', route: '/(tabs)/assistant', icon: 'chatbubble-ellipses-outline' },
  { label: 'Tasks & approvals', route: '/(tabs)/tasks', icon: 'checkbox-outline' },
  { label: 'Business modules', route: '/(tabs)/workspace', icon: 'grid-outline' },
  { label: 'Settings', route: '/(tabs)/settings', icon: 'settings-outline' },
] as const;

export function MobileDrawer({ visible, onClose, dark = true }: { visible: boolean; onClose: () => void; dark?: boolean }) {
  const router = useRouter();
  const c = VisaraColors[dark ? 'dark' : 'light'];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.scrim} onPress={onClose} />
        <View style={[styles.drawer, { backgroundColor: c.surface, borderColor: c.border }]}>
          <View style={styles.brand}>
            <View style={styles.logo}><Text style={styles.logoText}>V</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.brandTitle, { color: c.text }]}>VISARA</Text>
              <Text style={[styles.brandSub, { color: c.muted }]}>VISIBYL TECHNOLOGIES</Text>
            </View>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Close menu"><Ionicons name="close" size={24} color={c.muted} /></TouchableOpacity>
          </View>
          <Text style={[styles.section, { color: c.muted }]}>WORKSPACE</Text>
          {items.map((item) => (
            <TouchableOpacity key={item.route} style={styles.item} onPress={() => { onClose(); router.push(item.route as never); }}>
              <Ionicons name={item.icon as never} size={21} color={c.accent} />
              <Text style={[styles.itemText, { color: c.text }]}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={17} color={c.muted} />
            </TouchableOpacity>
          ))}
          <View style={[styles.footer, { borderTopColor: c.border }]}>
            <Ionicons name="lock-closed-outline" size={15} color={c.muted} />
            <Text style={{ color: c.muted, fontSize: 11 }}>Private owner workspace</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.55)' },
  scrim: { flex: 1 },
  drawer: { width: '82%', maxWidth: 330, paddingTop: 58, paddingHorizontal: 18, borderRightWidth: 1 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 24 },
  logo: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#155EEF', alignItems: 'center', justifyContent: 'center' },
  logoText: { color: 'white', fontSize: 23, fontWeight: '900' },
  brandTitle: { fontSize: 18, fontWeight: '900', letterSpacing: 1 },
  brandSub: { fontSize: 10, marginTop: 2, letterSpacing: 1 },
  section: { fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 10, marginTop: 8 },
  item: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 13, paddingHorizontal: 12 },
  itemText: { flex: 1, fontSize: 14, fontWeight: '600' },
  footer: { marginTop: 'auto', paddingVertical: 18, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
});
