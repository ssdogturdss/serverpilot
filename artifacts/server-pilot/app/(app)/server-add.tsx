import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useServer } from '@/contexts/ServerContext';

type AuthType = 'password' | 'key';

export default function ServerAddScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { addServer } = useServer();
  const [name, setName] = useState('');
  const [host, setHost] = useState('');
  const [port, setPort] = useState('22');
  const [username, setUsername] = useState('ubuntu');
  const [authType, setAuthType] = useState<AuthType>('password');
  const [password, setPassword] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const isValid = name.trim() && host.trim() && username.trim() &&
    (authType === 'password' ? !!password.trim() : !!privateKey.trim());

  const handleAdd = async () => {
    if (!isValid) return;
    setIsLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await addServer({
        name: name.trim(),
        host: host.trim(),
        port: parseInt(port, 10) || 22,
        username: username.trim(),
        authType,
        password: authType === 'password' ? password.trim() : undefined,
        privateKey: authType === 'key' ? privateKey.trim() : undefined,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to add server');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32, gap: 20 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Connection info */}
        <Section title="Connection" colors={colors}>
          <Field label="Server Name" placeholder="My Ubuntu Server" value={name} onChangeText={setName} colors={colors} />
          <Field label="Hostname / IP" placeholder="192.168.1.100 or server.example.com" value={host} onChangeText={setHost} colors={colors} keyboardType="default" autoCapitalize="none" />
          <Field label="Port" placeholder="22" value={port} onChangeText={setPort} colors={colors} keyboardType="number-pad" />
          <Field label="Username" placeholder="ubuntu" value={username} onChangeText={setUsername} colors={colors} autoCapitalize="none" />
        </Section>

        {/* Auth type toggle */}
        <Section title="Authentication" colors={colors}>
          <View style={styles.authToggle}>
            {(['password', 'key'] as AuthType[]).map(type => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.authOption,
                  { backgroundColor: authType === type ? colors.primary : colors.card, borderColor: colors.border },
                ]}
                onPress={() => setAuthType(type)}
              >
                <Feather name={type === 'password' ? 'key' : 'file-text'} size={14} color={authType === type ? colors.primaryForeground : colors.mutedForeground} />
                <Text style={{ color: authType === type ? colors.primaryForeground : colors.mutedForeground, fontFamily: 'Inter_500Medium', fontSize: 13 }}>
                  {type === 'password' ? 'Password' : 'SSH Key'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {authType === 'password' ? (
            <Field label="Password" placeholder="Your SSH password" value={password} onChangeText={setPassword} colors={colors} secure />
          ) : (
            <Field
              label="Private Key"
              placeholder="Paste your private key (-----BEGIN...)"
              value={privateKey}
              onChangeText={setPrivateKey}
              colors={colors}
              multiline
              style={{ minHeight: 120, textAlignVertical: 'top' }}
            />
          )}
        </Section>

        {/* Tips */}
        <View style={[styles.tip, { backgroundColor: `${colors.primary}10`, borderColor: `${colors.primary}20` }]}>
          <Feather name="info" size={14} color={colors.primary} />
          <Text style={[styles.tipText, { color: colors.mutedForeground }]}>
            Make sure port {port || 22} is open on your server's firewall and SSH is enabled.
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.addBtn, { backgroundColor: colors.primary, opacity: isValid && !isLoading ? 1 : 0.4 }]}
          onPress={handleAdd}
          disabled={!isValid || isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <>
              <Feather name="plus" size={18} color={colors.primaryForeground} />
              <Text style={[styles.addBtnText, { color: colors.primaryForeground }]}>Add Server</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Section({ title, children, colors }: any) {
  return (
    <View style={{ gap: 12 }}>
      <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>{title.toUpperCase()}</Text>
      <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {children}
      </View>
    </View>
  );
}

function Field({ label, placeholder, value, onChangeText, colors, secure, multiline, keyboardType, autoCapitalize, style }: any) {
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <TextInput
        style={[styles.fieldInput, { color: colors.foreground, borderColor: colors.border }, style]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        secureTextEntry={!!secure}
        multiline={!!multiline}
        keyboardType={keyboardType ?? 'default'}
        autoCapitalize={autoCapitalize ?? 'none'}
        autoCorrect={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.5 },
  section: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 14 },
  field: { gap: 6 },
  fieldLabel: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  fieldInput: {
    fontSize: 14, fontFamily: 'Inter_400Regular', borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 8, paddingTop: 4,
  },
  authToggle: { flexDirection: 'row', gap: 10 },
  authOption: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    paddingVertical: 10, borderRadius: 10, borderWidth: 1,
  },
  tip: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 10, borderWidth: 1, alignItems: 'flex-start' },
  tipText: { flex: 1, fontSize: 12, fontFamily: 'Inter_400Regular', lineHeight: 18 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 14, paddingVertical: 16,
  },
  addBtnText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
});
