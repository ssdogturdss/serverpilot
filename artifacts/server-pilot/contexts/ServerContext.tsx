import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SERVERS_KEY = 'serverpilot_servers';
const ACTIVE_KEY = 'serverpilot_active_server';

export interface ServerConfig {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  authType: 'password' | 'key';
  password?: string;
  privateKey?: string;
  color: string;
  tags?: string[];
}

export interface SshPayload {
  host: string;
  port: number;
  username: string;
  authType: 'password' | 'key';
  password?: string | null;
  privateKey?: string | null;
}

const SERVER_COLORS = [
  '#22D3EE', '#10B981', '#F59E0B', '#8B5CF6',
  '#EF4444', '#3B82F6', '#EC4899', '#14B8A6',
];

interface ServerContextType {
  servers: ServerConfig[];
  activeServer: ServerConfig | null;
  isLoading: boolean;
  addServer: (server: Omit<ServerConfig, 'id' | 'color'>) => Promise<ServerConfig>;
  updateServer: (id: string, updates: Partial<ServerConfig>) => Promise<void>;
  removeServer: (id: string) => Promise<void>;
  setActiveServer: (id: string) => Promise<void>;
  sshPayload: SshPayload | null;
}

const ServerContext = createContext<ServerContextType | null>(null);

export function ServerProvider({ children }: { children: React.ReactNode }) {
  const [servers, setServers] = useState<ServerConfig[]>([]);
  const [activeServerId, setActiveServerId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [serversJson, activeId] = await Promise.all([
        AsyncStorage.getItem(SERVERS_KEY),
        AsyncStorage.getItem(ACTIVE_KEY),
      ]);
      if (serversJson) setServers(JSON.parse(serversJson));
      if (activeId) setActiveServerId(activeId);
    } catch (e) {
      console.warn('ServerContext load error:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const persistServers = async (updated: ServerConfig[]) => {
    await AsyncStorage.setItem(SERVERS_KEY, JSON.stringify(updated));
    setServers(updated);
  };

  const addServer = useCallback(async (serverData: Omit<ServerConfig, 'id' | 'color'>): Promise<ServerConfig> => {
    const id = Date.now().toString() + Math.random().toString(36).slice(2, 7);
    const color = SERVER_COLORS[servers.length % SERVER_COLORS.length];
    const newServer: ServerConfig = { ...serverData, id, color };
    const updated = [...servers, newServer];
    await persistServers(updated);
    // Auto-select if first server
    if (updated.length === 1) {
      await AsyncStorage.setItem(ACTIVE_KEY, id);
      setActiveServerId(id);
    }
    return newServer;
  }, [servers]);

  const updateServer = useCallback(async (id: string, updates: Partial<ServerConfig>) => {
    const updated = servers.map(s => s.id === id ? { ...s, ...updates } : s);
    await persistServers(updated);
  }, [servers]);

  const removeServer = useCallback(async (id: string) => {
    const updated = servers.filter(s => s.id !== id);
    await persistServers(updated);
    if (activeServerId === id) {
      const newActive = updated[0]?.id ?? null;
      if (newActive) {
        await AsyncStorage.setItem(ACTIVE_KEY, newActive);
      } else {
        await AsyncStorage.removeItem(ACTIVE_KEY);
      }
      setActiveServerId(newActive);
    }
  }, [servers, activeServerId]);

  const setActiveServer = useCallback(async (id: string) => {
    await AsyncStorage.setItem(ACTIVE_KEY, id);
    setActiveServerId(id);
  }, []);

  const activeServer = servers.find(s => s.id === activeServerId) ?? null;

  const sshPayload: SshPayload | null = activeServer ? {
    host: activeServer.host,
    port: activeServer.port,
    username: activeServer.username,
    authType: activeServer.authType,
    password: activeServer.password ?? null,
    privateKey: activeServer.privateKey ?? null,
  } : null;

  return (
    <ServerContext.Provider value={{
      servers,
      activeServer,
      isLoading,
      addServer,
      updateServer,
      removeServer,
      setActiveServer,
      sshPayload,
    }}>
      {children}
    </ServerContext.Provider>
  );
}

export function useServer() {
  const ctx = useContext(ServerContext);
  if (!ctx) throw new Error('useServer must be used within ServerProvider');
  return ctx;
}
