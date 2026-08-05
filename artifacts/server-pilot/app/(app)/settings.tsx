import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  Alert, TextInput, Modal, ActivityIndicator, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import {
  useListApiKeys, useCreateApiKey, useDeleteApiKey,
} from '@workspace/api-client-react';

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { logout } = useAuth();
  const [newKeyName, setNewKeyName] = useState('');
  const [showNewKey, setShowNewKey] = useState(false);
  const [createdKey, setCreatedKey] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const { data: apiKeys = [], refetch: refetchKeys } = useListApiKeys();
  const createKeyMutation = useCreateApiKey();
  const deleteKeyMutation = useDeleteApiKey();

  const handleCreateKey = async () => {
    if (!newKeyName.trim()) return;
    try {
      const result = await createKeyMutation.mutateAsync({ data: { name: newKeyName.trim() } });
      setCreatedKey((result as any).key);
      setNewKeyName('');
      setShowCreateModal(false);
      setShowNewKey(true);
      refetchKeys();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const handleDeleteKey = (id: number, name: string) => {
    Alert.alert('Revoke Key', `Revoke "${name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Revoke',
        style: 'destructive',
        onPress: async () => {
          await deleteKeyMutation.mutateAsync({ id });
          refetchKeys();
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        },
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'This will clear your session. You\'ll need your password to log back in.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.replace('/(auth)/');
        },
      },
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={[]}
        renderItem={null}
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32, gap: 24 }}
        ListHeaderComponent={
          <View style={{ gap: 24 }}>
            {/* API Keys */}
            <View style={{ gap: 12 }}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>API KEYS</Text>
                <TouchableOpacity onPress={() => setShowCreateModal(true)}>
                  <Feather name="plus" size={18} color={colors.primary} />
                </TouchableOpacity>
              </View>
              <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
                {(apiKeys as any[]).length === 0 ? (
                  <View style={styles.emptyKeys}>
                    <Feather name="key" size={24} color={colors.muted} />
                    <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                      No API keys yet. Create one to access the API programmatically.
                    </Text>
                  </View>
                ) : (
                  (apiKeys as any[]).map((key: any) => (
                    <View key={key.id} style={[styles.keyRow, { borderBottomColor: colors.border }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.keyName, { color: colors.foreground }]}>{key.name}</Text>
                        <Text style={[styles.keyPreview, { color: colors.mutedForeground }]}>{key.preview}</Text>
                      </View>
                      <TouchableOpacity onPress={() => handleDeleteKey(key.id, key.name)}>
                        <Feather name="trash-2" size={15} color={colors.destructive} />
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </View>
            </View>

            {/* Account */}
            <View style={{ gap: 12 }}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>ACCOUNT</Text>
              <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <SettingRow icon="activity" label="Audit Log" onPress={() => Alert.alert('Audit Log', 'View audit entries in the backend.')} colors={colors} />
                <SettingRow icon="shield" label="Security" onPress={() => {}} colors={colors} />
              </View>
            </View>

            {/* About */}
            <View style={{ gap: 12 }}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>ABOUT</Text>
              <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.aboutRow}>
                  <Text style={[styles.aboutLabel, { color: colors.mutedForeground }]}>Version</Text>
                  <Text style={[styles.aboutValue, { color: colors.foreground }]}>1.0.0</Text>
                </View>
                <View style={[styles.aboutRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                  <Text style={[styles.aboutLabel, { color: colors.mutedForeground }]}>Platform</Text>
                  <Text style={[styles.aboutValue, { color: colors.foreground }]}>
                    {Platform.OS === 'ios' ? 'iOS' : Platform.OS === 'android' ? 'Android' : 'Web'}
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.logoutBtn, { borderColor: colors.destructive }]}
              onPress={handleLogout}
            >
              <Feather name="log-out" size={16} color={colors.destructive} />
              <Text style={[styles.logoutText, { color: colors.destructive }]}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* Create API key modal */}
      <Modal visible={showCreateModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modal, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Create API Key</Text>
            <TextInput
              style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border }]}
              value={newKeyName}
              onChangeText={setNewKeyName}
              placeholder="Key name (e.g. CLI, Automation)"
              placeholderTextColor={colors.mutedForeground}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setShowCreateModal(false)}>
                <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_500Medium' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreateKey}
                style={[styles.modalOk, { backgroundColor: colors.primary, opacity: newKeyName.trim() ? 1 : 0.4 }]}
                disabled={!newKeyName.trim() || createKeyMutation.isPending}
              >
                {createKeyMutation.isPending
                  ? <ActivityIndicator size="small" color={colors.primaryForeground} />
                  : <Text style={{ color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }}>Create</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Show new key modal */}
      <Modal visible={showNewKey} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modal, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="check-circle" size={32} color={colors.accent} />
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>API Key Created</Text>
            <Text style={[styles.keyWarning, { color: colors.destructive }]}>
              Copy this key now. It will never be shown again.
            </Text>
            <View style={[styles.keyBox, { backgroundColor: colors.input, borderColor: colors.border }]}>
              <Text style={[styles.keyText, { color: colors.primary }]} selectable>{createdKey}</Text>
            </View>
            <TouchableOpacity
              style={[styles.modalOk, { backgroundColor: colors.primary }]}
              onPress={() => setShowNewKey(false)}
            >
              <Text style={{ color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function SettingRow({ icon, label, onPress, colors }: any) {
  return (
    <TouchableOpacity style={styles.settingRow} onPress={onPress} activeOpacity={0.7}>
      <Feather name={icon} size={16} color={colors.primary} />
      <Text style={[styles.settingLabel, { color: colors.foreground }]}>{label}</Text>
      <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  sectionTitle: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.5 },
  section: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  keyRow: {
    flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  keyName: { fontSize: 14, fontFamily: 'Inter_500Medium' },
  keyPreview: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 2 },
  emptyKeys: { padding: 20, alignItems: 'center', gap: 8 },
  emptyText: { fontSize: 13, fontFamily: 'Inter_400Regular', textAlign: 'center', lineHeight: 18 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  settingLabel: { flex: 1, fontSize: 14, fontFamily: 'Inter_400Regular' },
  aboutRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 14 },
  aboutLabel: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  aboutValue: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderRadius: 14, borderWidth: 1, paddingVertical: 14,
  },
  logoutText: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  modalOverlay: { flex: 1, backgroundColor: '#00000080', alignItems: 'center', justifyContent: 'center' },
  modal: { width: 300, borderRadius: 16, borderWidth: 1, padding: 20, gap: 14, alignItems: 'center' },
  modalTitle: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  modalInput: { width: '100%', borderRadius: 10, borderWidth: 1, padding: 10, fontSize: 14, fontFamily: 'Inter_400Regular' },
  modalActions: { flexDirection: 'row', gap: 16, alignItems: 'center', width: '100%', justifyContent: 'flex-end' },
  modalOk: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  keyWarning: { fontSize: 12, fontFamily: 'Inter_500Medium', textAlign: 'center' },
  keyBox: { borderRadius: 10, borderWidth: 1, padding: 12, width: '100%' },
  keyText: { fontSize: 12, fontFamily: 'Inter_400Regular', lineHeight: 18 },
});
