import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator, Alert, Modal, ScrollView, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useServer } from '@/contexts/ServerContext';
import { ContainerCard, type DockerContainer } from '@/components/ContainerCard';
import { useListDockerContainers, useDockerContainerAction, useGetDockerLogs, useListDockerImages } from '@workspace/api-client-react';

interface DockerImage {
  id: string;
  repository: string;
  tag: string;
  size: string;
  createdAt: string;
}

type TabType = 'containers' | 'images';

export default function DockerScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { sshPayload, activeServer } = useServer();
  const [activeTab, setActiveTab] = useState<TabType>('containers');
  const [containers, setContainers] = useState<DockerContainer[]>([]);
  const [images, setImages] = useState<DockerImage[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [logsContainer, setLogsContainer] = useState<string | null>(null);
  const [logsContent, setLogsContent] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const containerMutation = useListDockerContainers();
  const imagesMutation = useListDockerImages();
  const actionMutation = useDockerContainerAction();
  const logsMutation = useGetDockerLogs();

  const tabBarHeight = Platform.OS === 'web' ? 84 : 49 + insets.bottom;
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const loadContainers = useCallback(async () => {
    if (!sshPayload) return;
    setError(null);
    try {
      const data = await containerMutation.mutateAsync({ data: { ssh: sshPayload, serverId: activeServer?.id ?? null } });
      setContainers(data as DockerContainer[]);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to list containers');
    }
  }, [sshPayload, activeServer]);

  const loadImages = useCallback(async () => {
    if (!sshPayload) return;
    setError(null);
    try {
      const data = await imagesMutation.mutateAsync({ data: { ssh: sshPayload, serverId: activeServer?.id ?? null } });
      setImages(data as DockerImage[]);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to list images');
    }
  }, [sshPayload, activeServer]);

  useEffect(() => {
    if (sshPayload) {
      activeTab === 'containers' ? loadContainers() : loadImages();
    }
  }, [sshPayload, activeTab]);

  const onRefresh = async () => {
    setRefreshing(true);
    activeTab === 'containers' ? await loadContainers() : await loadImages();
    setRefreshing(false);
  };

  const handleAction = useCallback(async (containerId: string, action: 'start' | 'stop' | 'restart' | 'logs') => {
    if (!sshPayload) return;

    if (action === 'logs') {
      setLogsContainer(containerId);
      const result = await logsMutation.mutateAsync({ data: { ssh: sshPayload, containerId, lines: 200, serverId: activeServer?.id ?? null } });
      setLogsContent(result.logs);
      return;
    }

    if (action === 'restart' || action === 'stop') {
      Alert.alert(`${action.charAt(0).toUpperCase() + action.slice(1)} Container?`, `Are you sure you want to ${action} this container?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action.charAt(0).toUpperCase() + action.slice(1),
          style: action === 'stop' ? 'destructive' : 'default',
          onPress: () => doAction(containerId, action),
        },
      ]);
      return;
    }

    doAction(containerId, action);
  }, [sshPayload, activeServer]);

  const doAction = async (containerId: string, action: 'start' | 'stop' | 'restart' | 'remove') => {
    setActionLoading(containerId);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await actionMutation.mutateAsync({ data: { ssh: sshPayload!, containerId, action, serverId: activeServer?.id ?? null } });
      await loadContainers();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      Alert.alert('Error', err.message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setActionLoading(null);
    }
  };

  const runningCount = containers.filter(c => c.state === 'running').length;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8, borderBottomColor: colors.border }]}>
        <View>
          <Text style={[styles.title, { color: colors.foreground }]}>Docker</Text>
          {containers.length > 0 && (
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              {runningCount}/{containers.length} running
            </Text>
          )}
        </View>
        <TouchableOpacity onPress={onRefresh}>
          <Feather name="refresh-cw" size={18} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Tabs */}
      <View style={[styles.tabs, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {(['containers', 'images'] as TabType[]).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, { color: activeTab === tab ? colors.primary : colors.mutedForeground }]}>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
              {tab === 'containers' && containers.length > 0 ? ` (${containers.length})` : ''}
              {tab === 'images' && images.length > 0 ? ` (${images.length})` : ''}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {!sshPayload ? (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No server connected</Text>
        </View>
      ) : error ? (
        <View style={styles.empty}>
          <Feather name="alert-triangle" size={32} color={colors.destructive} />
          <Text style={{ color: colors.destructive, textAlign: 'center', marginTop: 8 }}>{error}</Text>
          <TouchableOpacity onPress={onRefresh} style={{ marginTop: 12 }}>
            <Text style={{ color: colors.primary }}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList<DockerContainer | DockerImage>
          data={activeTab === 'containers' ? containers : images}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 16, paddingBottom: tabBarHeight + 16, gap: 0 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          renderItem={({ item }) =>
            activeTab === 'containers' ? (
              <ContainerCard
                container={item as DockerContainer}
                onAction={action => handleAction(item.id, action)}
                isLoading={actionLoading === item.id}
              />
            ) : (
              <ImageRow image={item as DockerImage} colors={colors} />
            )
          }
          ListEmptyComponent={
            containerMutation.isPending || imagesMutation.isPending ? (
              <View style={styles.empty}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : (
              <View style={styles.empty}>
                <Feather name="box" size={40} color={colors.muted} />
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                  No {activeTab} found
                </Text>
              </View>
            )
          }
        />
      )}

      {/* Logs Modal */}
      <Modal visible={!!logsContainer} animationType="slide">
        <View style={[styles.logsModal, { backgroundColor: colors.background }]}>
          <View style={[styles.logsHeader, { borderBottomColor: colors.border, paddingTop: insets.top + 8 }]}>
            <Text style={[styles.logsTitle, { color: colors.foreground }]}>Container Logs</Text>
            <TouchableOpacity onPress={() => setLogsContainer(null)}>
              <Feather name="x" size={22} color={colors.foreground} />
            </TouchableOpacity>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 12 }}>
            {logsMutation.isPending ? (
              <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
            ) : (
              <Text style={[styles.logsText, { color: colors.terminalSuccess }]}>{logsContent}</Text>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function ImageRow({ image, colors }: { image: DockerImage; colors: any }) {
  return (
    <View style={[styles.imageRow, { borderBottomColor: colors.border }]}>
      <View style={[styles.imageIcon, { backgroundColor: `${colors.primary}15` }]}>
        <Feather name="layers" size={16} color={colors.primary} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium', fontSize: 13 }}>
          {image.repository}:{image.tag}
        </Text>
        <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_400Regular', fontSize: 11 }}>
          {image.id.slice(0, 12)} · {image.size}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 20, fontFamily: 'Inter_700Bold' },
  subtitle: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 2 },
  tabs: {
    flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  tabText: { fontSize: 14, fontFamily: 'Inter_500Medium' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  emptyText: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center' },
  imageRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  imageIcon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  logsModal: { flex: 1 },
  logsHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  logsTitle: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  logsText: { fontSize: 11, fontFamily: 'Inter_400Regular', lineHeight: 16 },
  terminalSuccess: {},
});
