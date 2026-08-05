import React, { useState, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useServer } from '@/contexts/ServerContext';
import { useExecuteCommand } from '@workspace/api-client-react';

interface TerminalEntry {
  id: string;
  command: string;
  output: string;
  exitCode: number;
  isError: boolean;
  timestamp: string;
}

const WELCOME = `ServerPilot Terminal v1.0\nType a command and press Enter.\nConnected via SSH proxy.\n`;

export default function TerminalScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { sshPayload, activeServer } = useServer();
  const [entries, setEntries] = useState<TerminalEntry[]>([]);
  const [input, setInput] = useState('');
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [cwd, setCwd] = useState('/');
  const listRef = useRef<FlatList>(null);
  const inputRef = useRef<TextInput>(null);
  const cmdMutation = useExecuteCommand();

  const submitCommand = useCallback(async () => {
    const cmd = input.trim();
    if (!cmd || !sshPayload) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const id = Date.now().toString();
    setInput('');
    setHistoryIndex(-1);
    setCommandHistory(prev => [cmd, ...prev.slice(0, 99)]);

    const entry: TerminalEntry = {
      id,
      command: cmd,
      output: '',
      exitCode: 0,
      isError: false,
      timestamp: new Date().toLocaleTimeString(),
    };
    setEntries(prev => [...prev, { ...entry, output: '…running…' }]);

    try {
      const result = await cmdMutation.mutateAsync({
        data: { ssh: sshPayload, command: cmd, serverId: activeServer?.id ?? null, cwd },
      });

      const combinedOutput = result.stdout + (result.stderr ? `\n[stderr] ${result.stderr}` : '');
      const isError = result.exitCode !== 0;

      // Update cwd if cd command
      if (cmd.startsWith('cd ') && !isError) {
        const target = cmd.slice(3).trim();
        if (target === '~') setCwd(`/home/${sshPayload.username}`);
        else if (target.startsWith('/')) setCwd(target);
        else setCwd(prev => `${prev}/${target}`.replace(/\/+/g, '/'));
      }

      setEntries(prev => prev.map(e =>
        e.id === id ? { ...e, output: combinedOutput || '(no output)', exitCode: result.exitCode, isError } : e
      ));
    } catch (err: any) {
      setEntries(prev => prev.map(e =>
        e.id === id ? { ...e, output: `Error: ${err.message}`, isError: true } : e
      ));
    }

    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
  }, [input, sshPayload, cwd, activeServer]);

  const navigateHistory = (direction: 'up' | 'down') => {
    if (direction === 'up' && historyIndex < commandHistory.length - 1) {
      const newIdx = historyIndex + 1;
      setHistoryIndex(newIdx);
      setInput(commandHistory[newIdx]);
    } else if (direction === 'down') {
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setInput('');
      } else {
        const newIdx = historyIndex - 1;
        setHistoryIndex(newIdx);
        setInput(commandHistory[newIdx]);
      }
    }
  };

  const clearTerminal = () => {
    setEntries([]);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const isLoading = cmdMutation.isPending;
  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const tabBarHeight = Platform.OS === 'web' ? 84 : 49 + insets.bottom;

  return (
    <View style={[styles.root, { backgroundColor: colors.terminalBg }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8, borderBottomColor: colors.border }]}>
        <View style={styles.terminalTitle}>
          <View style={styles.dots}>
            {['#EF4444', '#F59E0B', '#22C55E'].map(c => (
              <View key={c} style={[styles.dot, { backgroundColor: c }]} />
            ))}
          </View>
          <Text style={[styles.titleText, { color: colors.terminalText }]}>
            {activeServer ? `${sshPayload?.username}@${activeServer.host}` : 'No Server'}
          </Text>
        </View>
        <TouchableOpacity onPress={clearTerminal}>
          <Feather name="trash-2" size={16} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      {!sshPayload ? (
        <View style={styles.noServer}>
          <Text style={[styles.noServerText, { color: colors.mutedForeground }]}>
            No server connected. Add a server first.
          </Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
          <FlatList
            ref={listRef}
            data={entries}
            keyExtractor={item => item.id}
            style={styles.list}
            contentContainerStyle={{ padding: 12, paddingBottom: tabBarHeight + 8, gap: 8 }}
            ListHeaderComponent={
              <Text style={[styles.welcome, { color: colors.terminalText }]}>{WELCOME}</Text>
            }
            renderItem={({ item }) => (
              <View style={styles.entry}>
                <View style={styles.commandLine}>
                  <Text style={[styles.prompt, { color: colors.terminalPrompt }]}>
                    {sshPayload?.username}@{activeServer?.host}:~$
                  </Text>
                  <Text style={[styles.command, { color: colors.foreground }]}> {item.command}</Text>
                </View>
                <Text style={[
                  styles.output,
                  { color: item.isError ? colors.terminalError : colors.terminalSuccess },
                ]}>
                  {item.output}
                </Text>
                <Text style={[styles.exitCode, { color: item.exitCode !== 0 ? colors.destructive : colors.mutedForeground }]}>
                  [{item.exitCode}] {item.timestamp}
                </Text>
              </View>
            )}
            ListEmptyComponent={
              <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
                Try: ls, pwd, htop, df -h, free -h
              </Text>
            }
          />

          {/* Input bar */}
          <View style={[styles.inputBar, {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            paddingBottom: insets.bottom + 8,
          }]}>
            <View style={styles.historyBtns}>
              <TouchableOpacity onPress={() => navigateHistory('up')} style={styles.histBtn}>
                <Feather name="chevron-up" size={16} color={colors.mutedForeground} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => navigateHistory('down')} style={styles.histBtn}>
                <Feather name="chevron-down" size={16} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.inputPrompt, { color: colors.terminalPrompt }]}>$</Text>
            <TextInput
              ref={inputRef}
              style={[styles.input, { color: colors.foreground }]}
              value={input}
              onChangeText={setInput}
              placeholder="Enter command..."
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="send"
              onSubmitEditing={submitCommand}
              editable={!isLoading}
            />
            {isLoading
              ? <ActivityIndicator size="small" color={colors.primary} />
              : (
                <TouchableOpacity
                  onPress={submitCommand}
                  disabled={!input.trim()}
                  style={[styles.sendBtn, { backgroundColor: input.trim() ? colors.primary : colors.muted }]}
                >
                  <Feather name="arrow-right" size={14} color={input.trim() ? colors.primaryForeground : colors.mutedForeground} />
                </TouchableOpacity>
              )
            }
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  terminalTitle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  titleText: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  noServer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  noServerText: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center' },
  list: { flex: 1 },
  welcome: { fontSize: 12, fontFamily: 'Inter_400Regular', marginBottom: 8, opacity: 0.7 },
  entry: { gap: 3 },
  commandLine: { flexDirection: 'row', flexWrap: 'wrap' },
  prompt: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  command: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  output: { fontSize: 12, fontFamily: 'Inter_400Regular', lineHeight: 18 },
  exitCode: { fontSize: 10, fontFamily: 'Inter_400Regular', marginTop: 2 },
  emptyHint: { fontSize: 12, fontFamily: 'Inter_400Regular', textAlign: 'center', marginTop: 20 },
  inputBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 12, paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  historyBtns: { flexDirection: 'row', gap: 2 },
  histBtn: { padding: 4 },
  inputPrompt: { fontSize: 14, fontFamily: 'Inter_700Bold' },
  input: { flex: 1, fontSize: 13, fontFamily: 'Inter_400Regular', paddingVertical: 4 },
  sendBtn: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
