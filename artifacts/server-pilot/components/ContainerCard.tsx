import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';

export interface DockerContainer {
  id: string;
  name: string;
  image: string;
  status: string;
  state: string;
  ports: string;
  createdAt: string;
}

interface ContainerCardProps {
  container: DockerContainer;
  onAction: (action: 'start' | 'stop' | 'restart' | 'logs') => void;
  isLoading?: boolean;
}

export function ContainerCard({ container, onAction, isLoading }: ContainerCardProps) {
  const colors = useColors();
  const isRunning = container.state === 'running';

  const stateColor = isRunning ? colors.accent : colors.mutedForeground;
  const stateBg = isRunning ? `${colors.accent}20` : colors.muted;

  const handleAction = (action: 'start' | 'stop' | 'restart' | 'logs') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onAction(action);
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={[styles.stateDot, { backgroundColor: stateColor }]} />
        <View style={styles.titleBlock}>
          <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>
            {container.name.replace(/^\//, '')}
          </Text>
          <Text style={[styles.image, { color: colors.mutedForeground }]} numberOfLines={1}>
            {container.image}
          </Text>
        </View>
        <View style={[styles.stateBadge, { backgroundColor: stateBg }]}>
          <Text style={[styles.stateText, { color: stateColor }]}>
            {container.state}
          </Text>
        </View>
      </View>

      {container.ports ? (
        <Text style={[styles.ports, { color: colors.mutedForeground }]} numberOfLines={1}>
          {container.ports}
        </Text>
      ) : null}

      <View style={styles.actions}>
        {isRunning ? (
          <>
            <ActionBtn icon="square" label="Stop" color={colors.destructive} onPress={() => handleAction('stop')} disabled={!!isLoading} />
            <ActionBtn icon="refresh-cw" label="Restart" color={colors.warning} onPress={() => handleAction('restart')} disabled={!!isLoading} />
          </>
        ) : (
          <ActionBtn icon="play" label="Start" color={colors.accent} onPress={() => handleAction('start')} disabled={!!isLoading} />
        )}
        <ActionBtn icon="file-text" label="Logs" color={colors.primary} onPress={() => handleAction('logs')} disabled={!!isLoading} />
      </View>
    </View>
  );
}

function ActionBtn({ icon, label, color, onPress, disabled }: {
  icon: string; label: string; color: string; onPress: () => void; disabled: boolean;
}) {
  const colors = useColors();
  return (
    <TouchableOpacity
      style={[styles.actionBtn, { backgroundColor: `${color}15`, borderColor: `${color}30` }]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.7}
    >
      <Feather name={icon as any} size={14} color={color} />
      <Text style={[styles.actionLabel, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stateDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  titleBlock: {
    flex: 1,
    gap: 1,
  },
  name: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  image: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
  stateBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  stateText: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
  },
  ports: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
});
