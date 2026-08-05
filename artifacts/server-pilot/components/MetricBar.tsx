import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/useColors';

interface MetricBarProps {
  label: string;
  value: number; // 0–100
  detail?: string;
  unit?: string;
}

export function MetricBar({ label, value, detail, unit = '%' }: MetricBarProps) {
  const colors = useColors();
  const pct = Math.min(Math.max(value, 0), 100);

  const barColor = pct >= 90
    ? colors.destructive
    : pct >= 70
    ? colors.warning
    : colors.primary;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.label, { color: colors.foreground }]}>{label}</Text>
        <Text style={[styles.value, { color: barColor }]}>
          {Math.round(pct)}{unit}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.muted }]}>
        <View
          style={[
            styles.fill,
            { width: `${pct}%` as any, backgroundColor: barColor },
          ]}
        />
      </View>
      {detail ? (
        <Text style={[styles.detail, { color: colors.mutedForeground }]}>{detail}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  value: {
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  detail: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
});
