import React from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  Alert, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={[]}
        renderItem={null}
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32, gap: 24 }}
        ListHeaderComponent={
          <View style={{ gap: 24 }}>
            <View style={{ gap: 12 }}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>ACCESS</Text>
              <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <SettingRow icon="activity" label="Audit Log" onPress={() => Alert.alert('Audit Log', 'View audit entries in the backend.')} colors={colors} />
                <SettingRow icon="alert-triangle" label="Authentication Disabled" onPress={() => Alert.alert('Authentication Disabled', 'Anyone who can reach this API can control configured servers. Keep ServerPilot behind a private network or reverse proxy.')} colors={colors} />
              </View>
            </View>

            {/* About */}
            <View style={{ gap: 12 }}>
              <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>ABOUT</Text>
              <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.aboutRow}>
                  <Text style={[styles.aboutLabel, { color: colors.mutedForeground }]}>Version</Text>
                  <Text style={[styles.aboutValue, { color: colors.foreground }]}>1.0.0</Text>
                </View>
                <View style={[styles.aboutRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                  <Text style={[styles.aboutLabel, { color: colors.mutedForeground }]}>Platform</Text>
                  <Text style={[styles.aboutValue, { color: colors.foreground }]}>
                    {Platform.OS === 'ios' ? 'iOS' : Platform.OS === 'android' ? 'Android' : 'Web'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        }
      />
    </View>
  );
}

function SettingRow({ icon, label, onPress, colors }: any) {
  return (
    <TouchableOpacity style={styles.settingRow} onPress={onPress} activeOpacity={0.7}>
      <Feather name={icon} size={16} color={colors.primary} />
      <Text style={[styles.settingLabel, { color: colors.foreground }]}>{label}</Text>
      <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  sectionTitle: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.5 },
  section: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  settingLabel: { flex: 1, fontSize: 14, fontFamily: 'Inter_400Regular' },
  aboutRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 14 },
  aboutLabel: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  aboutValue: { fontSize: 13, fontFamily: 'Inter_500Medium' },
});
