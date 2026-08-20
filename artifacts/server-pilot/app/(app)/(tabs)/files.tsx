import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator, Alert, TextInput, Modal, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useServer } from '@/contexts/ServerContext';
import { FileItem, type FileEntry } from '@/components/FileItem';
import { useListFiles, useDeleteFile, useCreateDirectory, useRenameFile } from '@workspace/api-client-react';

export default function FilesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { sshPayload, activeServer } = useServer();
  const [currentPath, setCurrentPath] = useState('/');
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mkdirModal, setMkdirModal] = useState(false);
  const [newDirName, setNewDirName] = useState('');
  const [renameModal, setRenameModal] = useState<FileEntry | null>(null);
  const [newName, setNewName] = useState('');

  const listMutation = useListFiles();
  const deleteMutation = useDeleteFile();
  const mkdirMutation = useCreateDirectory();
  const renameMutation = useRenameFile();

  const tabBarHeight = Platform.OS === 'web' ? 84 : 49 + insets.bottom;
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const loadFiles = useCallback(async (path: string) => {
    if (!sshPayload) return;
    setError(null);
    try {
      const result = await listMutation.mutateAsync({
        data: { ssh: sshPayload, path, serverId: activeServer?.id ?? null },
      });
      const sorted = [...(result.entries as FileEntry[])].sort((a, b) => {
        if (a.type === 'directory' && b.type !== 'directory') return -1;
        if (a.type !== 'directory' && b.type === 'directory') return 1;
        return a.name.localeCompare(b.name);
      });
      setEntries(sorted);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to list files');
    }
  }, [sshPayload, activeServer]);

  useEffect(() => {
    if (sshPayload) loadFiles(currentPath);
  }, [sshPayload, currentPath]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadFiles(currentPath);
    setRefreshing(false);
  };

  const navigateTo = (path: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentPath(path);
    setEntries([]);
  };

  const goUp = () => {
    const parent = currentPath.split('/').slice(0, -1).join('/') || '/';
    navigateTo(parent);
  };

  const handleLongPress = (entry: FileEntry) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      entry.name,
      `Type: ${entry.type}\nSize: ${entry.size} bytes\nPath: ${entry.path}`,
      [
        {
          text: 'Rename',
          onPress: () => { setRenameModal(entry); setNewName(entry.name); },
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => confirmDelete(entry),
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const confirmDelete = (entry: FileEntry) => {
    Alert.alert(
      'Delete',
      `Are you sure you want to delete "${entry.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMutation.mutateAsync({
                data: { ssh: sshPayload!, path: entry.path, recursive: entry.type === 'directory', serverId: activeServer?.id ?? null },
              });
              await loadFiles(currentPath);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch (err: any) {
              Alert.alert('Error', err.message);
            }
          },
        },
      ]
    );
  };

  const handleMkdir = async () => {
    if (!newDirName.trim() || !sshPayload) return;
    const newPath = `${currentPath}/${newDirName.trim()}`.replace(/\/+/g, '/');
    try {
      await mkdirMutation.mutateAsync({ data: { ssh: sshPayload, path: newPath, serverId: activeServer?.id ?? null } });
      setMkdirModal(false);
      setNewDirName('');
      await loadFiles(currentPath);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const handleRename = async () => {
    if (!renameModal || !newName.trim() || !sshPayload) return;
    const newPath = renameModal.path.split('/').slice(0, -1).join('/') + '/' + newName.trim();
    try {
      await renameMutation.mutateAsync({ data: { ssh: sshPayload, oldPath: renameModal.path, newPath, serverId: activeServer?.id ?? null } });
      setRenameModal(null);
      await loadFiles(currentPath);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: any) {
      Alert.alert('Error', err.message);
    }
  };

  const breadcrumbs = currentPath.split('/').filter(Boolean);
  const isLoading = listMutation.isPending;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={goUp} disabled={currentPath === '/'} style={{ opacity: currentPath === '/' ? 0.3 : 1 }}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </TouchableOpacity>
        <ScrollBreadcrumb parts={breadcrumbs} currentPath={currentPath} onNavigate={navigateTo} colors={colors} />
        <View style={styles.headerActions}>
          {isLoading && <ActivityIndicator size="small" color={colors.primary} />}
          <TouchableOpacity onPress={() => setMkdirModal(true)}>
            <Feather name="folder-plus" size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {!sshPayload ? (
        <NoServer colors={colors} />
      ) : error ? (
        <View style={styles.errorState}>
          <Text style={{ color: colors.destructive }}>{error}</Text>
          <TouchableOpacity onPress={() => loadFiles(currentPath)}>
            <Text style={{ color: colors.primary, marginTop: 8 }}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={item => item.path}
          style={{ backgroundColor: colors.card }}
          contentContainerStyle={{ paddingBottom: tabBarHeight }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          renderItem={({ item }) => (
            <FileItem
              entry={item}
              onPress={() => item.type === 'directory' ? navigateTo(item.path) : {}}
              onLongPress={() => handleLongPress(item)}
            />
          )}
          ListEmptyComponent={
            !isLoading ? (
              <View style={styles.emptyDir}>
                <Feather name="folder" size={40} color={colors.muted} />
                <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Empty directory</Text>
              </View>
            ) : null
          }
        />
      )}

      {/* Mkdir Modal */}
      <Modal visible={mkdirModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>New Folder</Text>
            <TextInput
              style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.input }]}
              value={newDirName}
              onChangeText={setNewDirName}
              placeholder="Folder name"
              placeholderTextColor={colors.mutedForeground}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setMkdirModal(false)} style={styles.modalCancel}>
                <Text style={{ color: colors.mutedForeground }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleMkdir} style={[styles.modalOk, { backgroundColor: colors.primary }]}>
                <Text style={{ color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }}>Create</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Rename Modal */}
      <Modal visible={!!renameModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Rename</Text>
            <TextInput
              style={[styles.modalInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.input }]}
              value={newName}
              onChangeText={setNewName}
              placeholder="New name"
              placeholderTextColor={colors.mutedForeground}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setRenameModal(null)} style={styles.modalCancel}>
                <Text style={{ color: colors.mutedForeground }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleRename} style={[styles.modalOk, { backgroundColor: colors.primary }]}>
                <Text style={{ color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }}>Rename</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function ScrollBreadcrumb({ parts, currentPath, onNavigate, colors }: any) {
  return (
    <View style={styles.breadcrumb}>
      <TouchableOpacity onPress={() => onNavigate('/')}>
        <Feather name="home" size={14} color={parts.length === 0 ? colors.primary : colors.mutedForeground} />
      </TouchableOpacity>
      {parts.map((part: string, i: number) => {
        const path = '/' + parts.slice(0, i + 1).join('/');
        const isLast = i === parts.length - 1;
        return (
          <React.Fragment key={path}>
            <Text style={{ color: colors.mutedForeground }}>/</Text>
            <TouchableOpacity onPress={() => !isLast && onNavigate(path)}>
              <Text style={[styles.crumb, { color: isLast ? colors.foreground : colors.mutedForeground }]} numberOfLines={1}>
                {part}
              </Text>
            </TouchableOpacity>
          </React.Fragment>
        );
      })}
    </View>
  );
}

function NoServer({ colors }: any) {
  return (
    <View style={styles.errorState}>
      <Feather name="server" size={40} color={colors.muted} />
      <Text style={[styles.emptyText, { color: colors.mutedForeground, marginTop: 8 }]}>No server connected</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  breadcrumb: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 3, overflow: 'hidden' },
  crumb: { fontSize: 13, fontFamily: 'Inter_500Medium', maxWidth: 80 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  emptyDir: { alignItems: 'center', padding: 40, gap: 8 },
  emptyText: { fontSize: 14, fontFamily: 'Inter_400Regular' },
  errorState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  modalOverlay: { flex: 1, backgroundColor: '#00000080', alignItems: 'center', justifyContent: 'center' },
  modalBox: { width: 280, borderRadius: 16, borderWidth: 1, padding: 20, gap: 14 },
  modalTitle: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  modalInput: { borderRadius: 10, borderWidth: 1, padding: 10, fontSize: 14, fontFamily: 'Inter_400Regular' },
  modalActions: { flexDirection: 'row', gap: 10, justifyContent: 'flex-end' },
  modalCancel: { paddingHorizontal: 14, paddingVertical: 8 },
  modalOk: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
});
