import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  RefreshControl, ActivityIndicator, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useServer } from '@/contexts/ServerContext';
import { StatCard } from '@/components/StatCard';
import { MetricBar } from '@/components/MetricBar';
import { ProcessRow } from '@/components/ProcessRow';
import { useGetServerStats, useListProcesses } from '@workspace/api-client-react';

function formatBytes(b: number) {
  if (b >= 1e9) return `${(b / 1e9).toFixed(1)} GB`;
  if (b >= 1e6) return `${(b / 1e6).toFixed(1)} MB`;
  return `${(b / 1e3).toFixed(1)} KB`;
}

function formatUptime(seconds: number) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function DashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { activeServer, sshPayload, servers } = useServer();
  const [stats, setStats] = useState<any>(null);
  const [processes, setProcesses] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statsMutation = useGetServerStats();
  const processMutation = useListProcesses();

  const tabBarHeight = Platform.OS === 'web' ? 84 : 49 + insets.bottom;

  const load = useCallback(async () => {
    if (!sshPayload) return;
    setError(null);
    try {
      const [statsData, processData] = await Promise.all([
        statsMutation.mutateAsync({ data: { ssh: sshPayload, serverId: activeServer?.id ?? null } }),
        processMutation.mutateAsync({ data: { ssh: sshPayload, serverId: activeServer?.id ?? null } }),
      ]);
      setStats(statsData);
      setProcesses((processData as any[]).slice(0, 8));
    } catch (err: any) {
      setError(err?.message ?? 'Failed to connect to server');
    }
  }, [sshPayload, activeServer]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [load]);

  // Load on mount when server available
  React.useEffect(() => {
    if (sshPayload) load();
  }, [sshPayload]);

  const isLoading = statsMutation.isPending;
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={styles.serverBtn}
          onPress={() => router.push('/(app)/servers')}
          activeOpacity={0.7}
        >
          {activeServer ? (
            <>
              <View style={[styles.serverDot, { backgroundColor: activeServer.color }]} />
              <Text style={[styles.serverName, { color: colors.foreground }]} numberOfLines={1}>
                {activeServer.name}
              </Text>
              <Feather name="chevron-down" size={14} color={colors.mutedForeground} />
            </>
          ) : (
            <>
              <Feather name="plus-circle" size={16} color={colors.primary} />
              <Text style={[styles.serverName, { color: colors.primary }]}>Add Server</Text>
            </>
          )}
        </TouchableOpacity>

        <View style={styles.headerRight}>
          {isLoading && <ActivityIndicator size="small" color={colors.primary} />}
          <TouchableOpacity onPress={() => router.push('/(app)/monitoring')}>
            <Feather name="activity" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/(app)/settings')}>
            <Feather name="settings" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </View>

      {!activeServer ? (
        <NoServerState colors={colors} />
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={{ paddingBottom: tabBarHeight + 16, paddingHorizontal: 16, paddingTop: 16, gap: 16 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          showsVerticalScrollIndicator={false}
        >
          {error && (
            <View style={[styles.errorBanner, { backgroundColor: `${colors.destructive}15`, borderColor: `${colors.destructive}30` }]}>
              <Feather name="alert-circle" size={14} color={colors.destructive} />
              <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
              <TouchableOpacity onPress={load}>
                <Text style={{ color: colors.destructive, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>Retry</Text>
              </TouchableOpacity>
            </View>
          )}

          {stats ? (
            <>
              {/* Gauges row */}
              <View style={styles.gaugeRow}>
                <StatCard label="CPU" value={stats.cpu} detail={`${stats.loadAvg?.[0]?.toFixed(2)} avg`} />
                <StatCard label="RAM" value={stats.memory?.percent ?? 0} detail={`${formatBytes(stats.memory?.used ?? 0)} used`} />
                <StatCard label="Disk" value={stats.disk?.percent ?? 0} detail={`${formatBytes(stats.disk?.used ?? 0)} used`} />
              </View>

              {/* Info card */}
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <InfoRow icon="server" label="Hostname" value={stats.hostname} colors={colors} />
                <InfoRow icon="cpu" label="OS" value={stats.os} colors={colors} />
                <InfoRow icon="clock" label="Uptime" value={formatUptime(stats.uptime)} colors={colors} />
                {stats.temperature != null && (
                  <InfoRow icon="thermometer" label="Temp" value={`${stats.temperature.toFixed(1)}°C`} colors={colors} />
                )}
                <InfoRow icon="bar-chart-2" label="Load" value={`${stats.loadAvg?.map((l: number) => l.toFixed(2)).join(' / ')}`} colors={colors} />
              </View>

              {/* Network */}
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Network</Text>
                <View style={styles.netRow}>
                  <NetStat label="Total RX" value={formatBytes(stats.networkRx)} icon="arrow-down-left" color={colors.accent} colors={colors} />
                  <NetStat label="Total TX" value={formatBytes(stats.networkTx)} icon="arrow-up-right" color={colors.primary} colors={colors} />
                </View>
              </View>

              {/* Quick actions */}
              <View style={styles.quickActions}>
                <QuickAction icon="terminal" label="Terminal" onPress={() => router.push('/(app)/(tabs)/terminal')} color={colors.primary} colors={colors} />
                <QuickAction icon="folder" label="Files" onPress={() => router.push('/(app)/(tabs)/files')} color={colors.accent} colors={colors} />
                <QuickAction icon="box" label="Docker" onPress={() => router.push('/(app)/(tabs)/docker')} color={colors.warning} colors={colors} />
                <QuickAction icon="github" label="GitHub" onPress={() => router.push('/(app)/monitoring')} color={colors.primary} colors={colors} />
              </View>
            </>
          ) : !error && (
            <View style={styles.loadingState}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
                Connecting to {activeServer.name}...
              </Text>
            </View>
          )}

          {/* Processes */}
          {processes.length > 0 && (
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, paddingHorizontal: 0 }]}>
              <View style={[styles.procHeader, { paddingHorizontal: 16 }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Processes</Text>
                <Text style={[styles.procMeta, { color: colors.mutedForeground }]}>CPU · MEM</Text>
              </View>
              <View style={[styles.procTableHeader, { borderBottomColor: colors.border }]}>
                {['PID', 'USER', 'CPU%  MEM%', 'COMMAND'].map(h => (
                  <Text key={h} style={[styles.procTH, { color: colors.mutedForeground }]}>{h}</Text>
                ))}
              </View>
              {processes.map((p, i) => (
                <ProcessRow key={`${p.pid}-${i}`} process={p} />
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

function InfoRow({ icon, label, value, colors }: any) {
  return (
    <View style={styles.infoRow}>
      <Feather name={icon} size={14} color={colors.mutedForeground} />
      <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: colors.foreground }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function NetStat({ label, value, icon, color, colors }: any) {
  return (
    <View style={styles.netStat}>
      <Feather name={icon} size={16} color={color} />
      <Text style={[styles.netValue, { color }]}>{value}</Text>
      <Text style={[styles.netLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

function QuickAction({ icon, label, onPress, color, colors }: any) {
  return (
    <TouchableOpacity
      style={[styles.quickBtn, { backgroundColor: `${color}15`, borderColor: `${color}25` }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Feather name={icon} size={20} color={color} />
      <Text style={[styles.quickLabel, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function NoServerState({ colors }: any) {
  return (
    <View style={styles.emptyState}>
      <Feather name="server" size={48} color={colors.muted} />
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No server connected</Text>
      <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
        Add a server to start monitoring and managing it
      </Text>
      <TouchableOpacity
        style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
        onPress={() => router.push('/(app)/servers')}
      >
        <Feather name="plus" size={16} color={colors.primaryForeground} />
        <Text style={[styles.emptyBtnText, { color: colors.primaryForeground }]}>Add Server</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    justifyContent: 'space-between',
  },
  serverBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  serverDot: { width: 8, height: 8, borderRadius: 4 },
  serverName: { fontSize: 16, fontFamily: 'Inter_600SemiBold', maxWidth: 160 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  scroll: { flex: 1 },
  gaugeRow: { flexDirection: 'row', gap: 10 },
  card: {
    borderRadius: 16, borderWidth: 1,
    padding: 16, gap: 12,
  },
  sectionTitle: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoLabel: { fontSize: 12, fontFamily: 'Inter_400Regular', width: 70 },
  infoValue: { flex: 1, fontSize: 13, fontFamily: 'Inter_500Medium', textAlign: 'right' },
  netRow: { flexDirection: 'row', gap: 24 },
  netStat: { gap: 2 },
  netValue: { fontSize: 16, fontFamily: 'Inter_700Bold' },
  netLabel: { fontSize: 11, fontFamily: 'Inter_400Regular' },
  quickActions: { flexDirection: 'row', gap: 10 },
  quickBtn: {
    flex: 1, borderRadius: 14, borderWidth: 1,
    alignItems: 'center', paddingVertical: 14, gap: 6,
  },
  quickLabel: { fontSize: 11, fontFamily: 'Inter_500Medium' },
  loadingState: { alignItems: 'center', gap: 12, paddingVertical: 40 },
  loadingText: { fontSize: 14, fontFamily: 'Inter_400Regular' },
  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    padding: 12, borderRadius: 10, borderWidth: 1,
  },
  errorText: { flex: 1, fontSize: 13, fontFamily: 'Inter_400Regular' },
  procHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  procMeta: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  procTableHeader: {
    flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  procTH: { fontSize: 10, fontFamily: 'Inter_500Medium', flex: 1 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 32 },
  emptyTitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold' },
  emptyText: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center', lineHeight: 20 },
  emptyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, marginTop: 8,
  },
  emptyBtnText: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
});
