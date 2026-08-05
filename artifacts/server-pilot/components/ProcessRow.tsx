import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/useColors';

export interface ProcessInfo {
  pid: string;
  user: string;
  cpu: string;
  memory: string;
  command: string;
  status: string;
}

interface ProcessRowProps {
  process: ProcessInfo;
}

export function ProcessRow({ process }: ProcessRowProps) {
  const colors = useColors();
  const cpuNum = parseFloat(process.cpu) || 0;
  const cpuColor = cpuNum > 50 ? colors.destructive : cpuNum > 20 ? colors.warning : colors.accent;

  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Text style={[styles.pid, { color: colors.mutedForeground }]}>{process.pid}</Text>
      <Text style={[styles.user, { color: colors.foreground }]}>{process.user}</Text>
      <View style={styles.metrics}>
        <Text style={[styles.cpu, { color: cpuColor }]}>{process.cpu}%</Text>
        <Text style={[styles.mem, { color: colors.primary }]}>{process.memory}%</Text>
      </View>
      <Text style={[styles.cmd, { color: colors.foreground }]} numberOfLines={1}>
        {process.command}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pid: {
    width: 40,
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    textAlign: 'right',
  },
  user: {
    width: 60,
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
  },
  metrics: {
    flexDirection: 'row',
    gap: 8,
    width: 80,
  },
  cpu: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    width: 36,
  },
  mem: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
    width: 36,
  },
  cmd: {
    flex: 1,
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
});
