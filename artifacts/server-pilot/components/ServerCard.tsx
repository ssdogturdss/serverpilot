import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import type { ServerConfig } from '@/contexts/ServerContext';

interface ServerCardProps {
  server: ServerConfig;
  isActive: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function ServerCard({ server, isActive, onSelect, onEdit, onDelete }: ServerCardProps) {
  const colors = useColors();

  return (
    <TouchableOpacity
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: isActive ? server.color : colors.border },
      ]}
      onPress={onSelect}
      activeOpacity={0.8}
    >
      <View style={[styles.colorDot, { backgroundColor: server.color }]} />
      <View style={styles.info}>
        <Text style={[styles.name, { color: colors.foreground }]}>{server.name}</Text>
        <Text style={[styles.host, { color: colors.mutedForeground }]}>
          {server.username}@{server.host}:{server.port}
        </Text>
      </View>
      {isActive && (
        <View style={[styles.activeBadge, { backgroundColor: `${server.color}20` }]}>
          <Text style={[styles.activeText, { color: server.color }]}>Active</Text>
        </View>
      )}
      <TouchableOpacity onPress={onEdit} style={styles.iconBtn}>
        <Feather name="edit-2" size={15} color={colors.mutedForeground} />
      </TouchableOpacity>
      <TouchableOpacity onPress={onDelete} style={styles.iconBtn}>
        <Feather name="trash-2" size={15} color={colors.destructive} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 10,
    marginBottom: 10,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  host: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  activeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  activeText: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
  },
  iconBtn: {
    padding: 4,
  },
});
