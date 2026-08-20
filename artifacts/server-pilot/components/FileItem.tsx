import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';

export interface FileEntry {
  name: string;
  path: string;
  type: 'file' | 'directory' | 'symlink' | 'other';
  size: number;
  permissions: string;
  modifiedAt: string;
  owner: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function getIcon(type: string, name: string) {
  if (type === 'directory') return 'folder';
  if (type === 'symlink') return 'link';
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    js: 'code', ts: 'code', jsx: 'code', tsx: 'code',
    py: 'code', sh: 'terminal', bash: 'terminal',
    json: 'file-text', yaml: 'file-text', yml: 'file-text', md: 'file-text', txt: 'file-text',
    png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', svg: 'image',
    zip: 'archive', tar: 'archive', gz: 'archive',
    log: 'list',
  };
  return (map[ext] as any) ?? 'file';
}

interface FileItemProps {
  entry: FileEntry;
  onPress: () => void;
  onLongPress: () => void;
}

export function FileItem({ entry, onPress, onLongPress }: FileItemProps) {
  const colors = useColors();
  const isDir = entry.type === 'directory';
  const icon = getIcon(entry.type, entry.name);
  const iconColor = isDir ? colors.primary : colors.mutedForeground;

  return (
    <TouchableOpacity
      style={[styles.row, { borderBottomColor: colors.border }]}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.7}
    >
      <View style={[styles.iconWrap, { backgroundColor: isDir ? `${colors.primary}15` : colors.muted }]}>
        <Feather name={icon as any} size={18} color={iconColor} />
      </View>
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
          {entry.name}
        </Text>
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          {isDir ? 'Directory' : formatBytes(entry.size)} · {entry.modifiedAt}
        </Text>
      </View>
      {isDir && (
        <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  meta: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
});
