import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';

export default function SetupScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { setup } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const isValid = password.length >= 6 && password === confirm;

  const handleSetup = async () => {
    if (!isValid) return;
    setIsLoading(true);
    try {
      await setup(password);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/(app)/(tabs)/dashboard');
    } catch (err: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      // Authentication is disabled, so route directly to the dashboard.
      if (err?.message?.includes('already') || err?.status === 409) {
        router.replace('/(app)/(tabs)/dashboard');
      } else {
        Alert.alert('Setup Failed', err.message ?? 'Could not set up the app');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logoArea}>
          <View style={[styles.logoCircle, { backgroundColor: `${colors.primary}15`, borderColor: `${colors.primary}30` }]}>
            <Feather name="server" size={36} color={colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.foreground }]}>Welcome to ServerPilot</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Create a master password to secure your server access. You'll use this to unlock the app.
          </Text>
        </View>

        <View style={styles.features}>
          {[
            { icon: 'shield', text: 'Biometric authentication' },
            { icon: 'server', text: 'Manage multiple servers' },
            { icon: 'terminal', text: 'SSH terminal access' },
            { icon: 'cpu', text: 'Real-time system monitoring' },
          ].map(f => (
            <View key={f.icon} style={styles.featureRow}>
              <View style={[styles.featureIcon, { backgroundColor: `${colors.primary}15` }]}>
                <Feather name={f.icon as any} size={14} color={colors.primary} />
              </View>
              <Text style={[styles.featureText, { color: colors.foreground }]}>{f.text}</Text>
            </View>
          ))}
        </View>

        <View style={styles.form}>
          <InputField
            icon="lock"
            placeholder="Master password (min. 6 chars)"
            value={password}
            onChangeText={setPassword}
            secure
            colors={colors}
          />
          <InputField
            icon="check"
            placeholder="Confirm password"
            value={confirm}
            onChangeText={setConfirm}
            secure
            colors={colors}
            error={confirm.length > 0 && password !== confirm ? 'Passwords do not match' : undefined}
          />

          <TouchableOpacity
            style={[
              styles.btn,
              { backgroundColor: colors.primary, opacity: isValid && !isLoading ? 1 : 0.4 },
            ]}
            onPress={handleSetup}
            disabled={!isValid || isLoading}
          >
            {isLoading
              ? <ActivityIndicator color={colors.primaryForeground} />
              : <>
                  <Feather name="arrow-right" size={18} color={colors.primaryForeground} />
                  <Text style={[styles.btnText, { color: colors.primaryForeground }]}>Get Started</Text>
                </>
            }
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function InputField({ icon, placeholder, value, onChangeText, secure, colors, error }: any) {
  const [show, setShow] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      <View style={[styles.inputWrap, { backgroundColor: colors.card, borderColor: error ? colors.destructive : colors.border }]}>
        <Feather name={icon} size={16} color={colors.mutedForeground} />
        <TextInput
          style={[styles.input, { color: colors.foreground }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.mutedForeground}
          secureTextEntry={secure && !show}
          autoCapitalize="none"
        />
        {secure && (
          <TouchableOpacity onPress={() => setShow(v => !v)}>
            <Feather name={show ? 'eye-off' : 'eye'} size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        )}
      </View>
      {error && <Text style={{ color: colors.destructive, fontSize: 12, marginLeft: 4 }}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: {
    flexGrow: 1,
    paddingHorizontal: 28,
    gap: 32,
  },
  logoArea: { alignItems: 'center', gap: 12 },
  logoCircle: {
    width: 80, height: 80, borderRadius: 40,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1,
  },
  title: { fontSize: 24, fontFamily: 'Inter_700Bold', textAlign: 'center', letterSpacing: -0.5 },
  subtitle: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center', lineHeight: 20 },
  features: { gap: 10 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureIcon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  featureText: { fontSize: 14, fontFamily: 'Inter_400Regular' },
  form: { gap: 12 },
  inputWrap: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1,
    paddingHorizontal: 16, paddingVertical: 14, gap: 10,
  },
  input: { flex: 1, fontSize: 15, fontFamily: 'Inter_400Regular' },
  btn: {
    borderRadius: 14, paddingVertical: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  btnText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
});
