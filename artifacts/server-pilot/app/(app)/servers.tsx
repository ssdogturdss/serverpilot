import React from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useServer } from '@/contexts/ServerContext';
import { ServerCard } from '@/components/ServerCard';

export default function ServersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { servers, activeServer, setActiveServer, removeServer } = useServer();

  const handleDelete = (id: string, name: string) => {
    Alert.alert('Remove Server', `Remove "${name}" from your server list?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          await removeServer(id);
        },
      },
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={servers}
        keyExtractor={s => s.id}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 24,
        }}
        ListHeaderComponent={
          <View style={{ marginBottom: 16 }}>
            <Text style={[styles.heading, { color: colors.foreground }]}>My Servers</Text>
            <Text style={[styles.sub, { color: colors.mutedForeground }]}>
              {servers.length} server{servers.length !== 1 ? 's' : ''} configured
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <ServerCard
            server={item}
            isActive={activeServer?.id === item.id}
            onSelect={async () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              await setActiveServer(item.id);
              router.back();
            }}
            onEdit={() => {/* edit not yet implemented */}}
            onDelete={() => handleDelete(item.id, item.name)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="server" size={48} color={colors.muted} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No servers added</Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Add your first Ubuntu server to get started
            </Text>
          </View>
        }
        ListFooterComponent={
          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
            onPress={() => router.push('/(app)/server-add')}
          >
            <Feather name="plus" size={20} color={colors.primaryForeground} />
            <Text style={[styles.addBtnText, { color: colors.primaryForeground }]}>Add Server</Text>
          </TouchableOpacity>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  heading: { fontSize: 22, fontFamily: 'Inter_700Bold' },
  sub: { fontSize: 13, fontFamily: 'Inter_400Regular', marginTop: 4 },
  empty: { alignItems: 'center', paddingVertical: 40, gap: 10 },
  emptyTitle: { fontSize: 17, fontFamily: 'Inter_600SemiBold' },
  emptyText: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center' },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 14, paddingVertical: 16, marginTop: 8,
  },
  addBtnText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
});
