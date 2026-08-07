import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ActivityIndicator, ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useServer } from '@/contexts/ServerContext';
import { useAuth } from '@/contexts/AuthContext';
import { ChatMessage } from '@/components/ChatMessage';
import {
  useListOpenrouterConversations,
  useCreateOpenrouterConversation,
  useListOpenrouterMessages,
  useDeleteOpenrouterConversation,
} from '@workspace/api-client-react';

const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN ?? ''}`;

interface LocalMessage {
  id: number;
  conversationId: number;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

const QUICK_PROMPTS = [
  'Check server status',
  'List running Docker containers',
  'Show disk usage',
  'View recent system logs',
  'Check memory usage',
];

export default function AIScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { activeServer } = useServer();
  const { token } = useAuth();
  const [activeConvoId, setActiveConvoId] = useState<number | null>(null);
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [showConvoList, setShowConvoList] = useState(false);
  const listRef = useRef<FlatList>(null);
  const msgId = useRef(0);

  const { data: conversations = [], refetch: refetchConvos } = useListOpenrouterConversations();
  const createConvoMutation = useCreateOpenrouterConversation();
  const { data: savedMessages } = useListOpenrouterMessages(activeConvoId!, {
    query: { enabled: !!activeConvoId },
  });
  const deleteConvoMutation = useDeleteOpenrouterConversation();

  const tabBarHeight = Platform.OS === 'web' ? 84 : 49 + insets.bottom;
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  useEffect(() => {
    if (savedMessages && activeConvoId) {
      setMessages(savedMessages as LocalMessage[]);
    }
  }, [savedMessages]);

  const createNewConversation = async (firstMessage: string) => {
    const title = firstMessage.slice(0, 40) + (firstMessage.length > 40 ? '…' : '');
    const convo = await createConvoMutation.mutateAsync({ data: { title } });
    setActiveConvoId(convo.id);
    setMessages([]);
    refetchConvos();
    return convo.id;
  };

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim() || isStreaming) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setInput('');
    setIsStreaming(true);

    let convoId = activeConvoId;
    if (!convoId) {
      convoId = await createNewConversation(content);
    }

    const userMsg: LocalMessage = {
      id: --msgId.current,
      conversationId: convoId,
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    };
    const aiMsg: LocalMessage = {
      id: --msgId.current,
      conversationId: convoId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMsg, aiMsg]);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);

    try {
      const resp = await fetch(`${BASE_URL}/api/openrouter/conversations/${convoId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          content: activeServer
            ? `[Context: I'm managing server "${activeServer.name}" at ${activeServer.host}] ${content}`
            : content,
        }),
      });

      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`Server error ${resp.status}: ${errText}`);
      }

      const reader = resp.body?.getReader();
      if (!reader) throw new Error('Streaming not supported in this environment');

      const decoder = new TextDecoder();
      let accumulated = '';
      let lineBuffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        // Append chunk to line buffer and process complete lines
        lineBuffer += decoder.decode(value, { stream: true });
        const lines = lineBuffer.split('\n');
        lineBuffer = lines.pop() ?? ''; // keep incomplete last line

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const data = JSON.parse(line.slice(6));
            if (data.error) throw new Error(data.error);
            if (data.content) {
              accumulated += data.content;
              setMessages(prev => prev.map(m =>
                m.id === aiMsg.id ? { ...m, content: accumulated } : m
              ));
              setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 10);
            }
          } catch (parseErr: any) {
            if (parseErr.message?.startsWith('Server error') || parseErr.message) {
              throw parseErr;
            }
          }
        }
      }
    } catch (err: any) {
      setMessages(prev => prev.map(m =>
        m.id === aiMsg.id ? { ...m, content: `⚠️ ${err.message ?? 'Something went wrong'}` } : m
      ));
    } finally {
      setIsStreaming(false);
    }
  }, [activeConvoId, isStreaming, token, activeServer]);

  const selectConversation = (id: number) => {
    setActiveConvoId(id);
    setShowConvoList(false);
  };

  const newConversation = () => {
    setActiveConvoId(null);
    setMessages([]);
    setShowConvoList(false);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => setShowConvoList(v => !v)} style={styles.convoBtn}>
          <Feather name="message-square" size={16} color={colors.primary} />
          <Text style={[styles.convoTitle, { color: colors.foreground }]} numberOfLines={1}>
            {activeConvoId
              ? ((conversations as any[]).find((c: any) => c.id === activeConvoId)?.title ?? 'Conversation')
              : 'ServerPilot AI'}
          </Text>
          <Feather name={showConvoList ? 'chevron-up' : 'chevron-down'} size={14} color={colors.mutedForeground} />
        </TouchableOpacity>
        <TouchableOpacity onPress={newConversation}>
          <Feather name="plus" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Conversation list dropdown */}
      {showConvoList && (
        <View style={[styles.convoList, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TouchableOpacity style={styles.newConvoRow} onPress={newConversation}>
            <Feather name="plus" size={14} color={colors.primary} />
            <Text style={{ color: colors.primary, fontFamily: 'Inter_500Medium', fontSize: 13 }}>New Conversation</Text>
          </TouchableOpacity>
          {(conversations as any[]).map((c: any) => (
            <TouchableOpacity
              key={c.id}
              style={[styles.convoRow, activeConvoId === c.id && { backgroundColor: `${colors.primary}10` }]}
              onPress={() => selectConversation(c.id)}
            >
              <Text style={{ color: colors.foreground, fontFamily: 'Inter_400Regular', fontSize: 13 }} numberOfLines={1}>
                {c.title}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item, i) => `${item.id}-${i}`}
          style={styles.messages}
          contentContainerStyle={{ paddingTop: 16, paddingBottom: tabBarHeight + 16 }}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            messages.length === 0 ? (
              <View style={styles.welcome}>
                <View style={[styles.aiAvatar, { backgroundColor: `${colors.primary}15`, borderColor: `${colors.primary}30` }]}>
                  <Feather name="cpu" size={28} color={colors.primary} />
                </View>
                <Text style={[styles.welcomeTitle, { color: colors.foreground }]}>ServerPilot AI</Text>
                <Text style={[styles.welcomeText, { color: colors.mutedForeground }]}>
                  {activeServer
                    ? `Ask me anything about ${activeServer.name}. I can help with commands, Docker, monitoring, and more.`
                    : 'Your intelligent server assistant. Add a server to get started.'}
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickScroll} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
                  {QUICK_PROMPTS.map(p => (
                    <TouchableOpacity
                      key={p}
                      style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}
                      onPress={() => sendMessage(p)}
                    >
                      <Text style={{ color: colors.foreground, fontFamily: 'Inter_400Regular', fontSize: 12 }}>{p}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <ChatMessage
              role={item.role}
              content={item.content}
              isStreaming={isStreaming && item.id === messages[messages.length - 1]?.id && item.role === 'assistant'}
            />
          )}
        />

        {/* Input */}
        <View style={[styles.inputBar, {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          paddingBottom: insets.bottom + 8,
        }]}>
          <TextInput
            style={[styles.input, { color: colors.foreground, backgroundColor: colors.input, borderColor: colors.border }]}
            value={input}
            onChangeText={setInput}
            placeholder="Ask anything about your server..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            maxLength={2000}
            returnKeyType="send"
            editable={!isStreaming}
          />
          <TouchableOpacity
            style={[styles.sendBtn, { backgroundColor: isStreaming || !input.trim() ? colors.muted : colors.primary }]}
            onPress={() => sendMessage(input)}
            disabled={isStreaming || !input.trim()}
          >
            {isStreaming
              ? <ActivityIndicator size="small" color={colors.mutedForeground} />
              : <Feather name="send" size={16} color={input.trim() ? colors.primaryForeground : colors.mutedForeground} />
            }
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  convoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  convoTitle: { fontSize: 16, fontFamily: 'Inter_600SemiBold', maxWidth: 200 },
  convoList: {
    position: 'absolute', top: 60, left: 16, right: 16, zIndex: 100,
    borderRadius: 12, borderWidth: 1, overflow: 'hidden', maxHeight: 300,
  },
  newConvoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  convoRow: { padding: 14 },
  messages: { flex: 1 },
  welcome: { alignItems: 'center', padding: 24, gap: 12 },
  aiAvatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  welcomeTitle: { fontSize: 20, fontFamily: 'Inter_700Bold' },
  welcomeText: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center', lineHeight: 20 },
  quickScroll: { marginTop: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 10,
    paddingHorizontal: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1, fontSize: 14, fontFamily: 'Inter_400Regular',
    borderRadius: 20, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10,
    maxHeight: 100, lineHeight: 20,
  },
  sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
