import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  ActivityIndicator, ScrollView, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useServer } from '@/contexts/ServerContext';
import { useGetSystemLogs } from '@workspace/api-client-react';

type LogSource = 'syslog' | 'auth' | 'nginx' | 'docker' | 'kern';

const SOURCES: { id: LogSource; label: string; icon: string }[] = [
  { id: 'syslog', label: 'System', icon: 'cpu' },
  { id: 'auth', label: 'Auth', icon: 'shield' },
  { id: 'nginx', label: 'Nginx', icon: 'globe' },
  { id: 'docker', label: 'Docker', icon: 'box' },
  { id: 'kern', label: 'Kernel', icon: 'terminal' },
];

export default function MonitoringScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { sshPayload, activeServer } = useServer();
  const [activeSource, setActiveSource] = useState<LogSource>('syslog');
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const logsMutation = useGetSystemLogs();

  const loadLogs = useCallback(async (source: LogSource) => {
    if (!sshPayload) return;
    setError(null);
    setLogs([]);
    try {
      const result = await logsMutation.mutateAsync({
        data: { ssh: sshPayload, source, lines: 200, serverId: activeServer?.id ?? null },
      });
      setLogs((result as any).lines as string[]);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load logs');
    }
  }, [sshPayload, activeServer]);

  const handleSourceChange = (source: LogSource) => {
    setActiveSource(source);
    loadLogs(source);
  };

  const isLoading = logsMutation.isPending;

  function getLogColor(line: string) {
    const lower = line.toLowerCase();
    if (lower.includes('error') || lower.includes('fail') || lower.includes('crit')) return colors.destructive;
    if (lower.includes('warn')) return colors.warning;
    if (lower.includes('info') || lower.includes('success')) return colors.accent;
    return colors.foreground;
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Source selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.sourcesScroll, { borderBottomColor: colors.border }]}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingVertical: 10 }}
      >
        {SOURCES.map(src => (
          <TouchableOpacity
            key={src.id}
            style={[
              styles.sourceChip,
              {
                backgroundColor: activeSource === src.id ? colors.primary : colors.card,
                borderColor: activeSource === src.id ? colors.primary : colors.border,
              },
            ]}
            onPress={() => handleSourceChange(src.id)}
          >
            <Feather name={src.icon as any} size={12} color={activeSource === src.id ? colors.primaryForeground : colors.mutedForeground} />
            <Text style={[styles.sourceLabel, { color: activeSource === src.id ? colors.primaryForeground : colors.mutedForeground }]}>
              {src.label}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[styles.sourceChip, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => loadLogs(activeSource)}
        >
          <Feather name="refresh-cw" size={12} color={colors.primary} />
          <Text style={[styles.sourceLabel, { color: colors.primary }]}>Refresh</Text>
        </TouchableOpacity>
      </ScrollView>

      {!sshPayload ? (
        <View style={styles.empty}>
          <Feather name="server" size={40} color={colors.muted} />
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No server connected</Text>
        </View>
      ) : logs.length === 0 && !isLoading && !error ? (
        <View style={styles.empty}>
          <TouchableOpacity
            style={[styles.loadBtn, { backgroundColor: colors.primary }]}
            onPress={() => loadLogs(activeSource)}
          >
            <Feather name="download" size={16} color={colors.primaryForeground} />
            <Text style={[styles.loadBtnText, { color: colors.primaryForeground }]}>
              Load {SOURCES.find(s => s.id === activeSource)?.label} Logs
            </Text>
          </TouchableOpacity>
        </View>
      ) : isLoading ? (
        <View style={styles.empty}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Loading logs...</Text>
        </View>
      ) : error ? (
        <View style={styles.empty}>
          <Text style={{ color: colors.destructive, textAlign: 'center' }}>{error}</Text>
          <TouchableOpacity onPress={() => loadLogs(activeSource)} style={{ marginTop: 12 }}>
            <Text style={{ color: colors.primary }}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={logs.slice().reverse()}
          keyExtractor={(_, i) => String(i)}
          style={[styles.logList, { backgroundColor: colors.terminalBg }]}
          contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 16 }}
          renderItem={({ item }) => (
            <Text style={[styles.logLine, { color: getLogColor(item) }]} selectable>
              {item}
            </Text>
          )}
          ListHeaderComponent={
            <Text style={[styles.logCount, { color: colors.mutedForeground }]}>
              {logs.length} lines · {SOURCES.find(s => s.id === activeSource)?.label} · {activeServer?.name}
            </Text>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  sourcesScroll: { borderBottomWidth: StyleSheet.hairlineWidth },
  sourceChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1,
  },
  sourceLabel: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  emptyText: { fontSize: 14, fontFamily: 'Inter_400Regular' },
  loadBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  loadBtnText: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  logList: { flex: 1 },
  logCount: { fontSize: 11, fontFamily: 'Inter_400Regular', marginBottom: 8 },
  logLine: { fontSize: 11, fontFamily: 'Inter_400Regular', lineHeight: 17, marginBottom: 1 },
});
