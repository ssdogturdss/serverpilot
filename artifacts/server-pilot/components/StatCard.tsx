import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';

interface StatCardProps {
  label: string;
  value: number; // 0–100
  unit?: string;
  detail?: string;
  size?: number;
}

function getColor(value: number, colors: ReturnType<typeof useColors>) {
  if (value >= 90) return colors.destructive;
  if (value >= 70) return colors.warning;
  return colors.primary;
}

export function StatCard({ label, value, unit = '%', detail, size = 80 }: StatCardProps) {
  const colors = useColors();
  const radius = (size - 12) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(Math.max(value, 0), 100);
  const strokeDashoffset = circumference * (1 - progress / 100);
  const color = getColor(progress, colors);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Svg width={size} height={size}>
        {/* Background track */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.muted}
          strokeWidth={6}
          fill="none"
        />
        {/* Progress arc */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={6}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.center}>
        <Text style={[styles.value, { color }]}>{Math.round(progress)}</Text>
        <Text style={[styles.unit, { color: colors.mutedForeground }]}>{unit}</Text>
      </View>
      <Text style={[styles.label, { color: colors.foreground }]}>{label}</Text>
      {detail ? (
        <Text style={[styles.detail, { color: colors.mutedForeground }]}>{detail}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    gap: 4,
    flex: 1,
  },
  center: {
    position: 'absolute',
    top: 22,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 1,
  },
  value: {
    fontSize: 17,
    fontWeight: '700' as const,
    fontFamily: 'Inter_700Bold',
  },
  unit: {
    fontSize: 9,
    fontFamily: 'Inter_500Medium',
  },
  label: {
    fontSize: 12,
    fontWeight: '600' as const,
    fontFamily: 'Inter_600SemiBold',
    marginTop: 2,
  },
  detail: {
    fontSize: 10,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
});
