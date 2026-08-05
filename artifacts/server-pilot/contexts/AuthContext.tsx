import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';
import { setBaseUrl, setAuthTokenGetter } from '@workspace/api-client-react';

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN ?? '';
const BASE_URL = `https://${DOMAIN}`;

// Set base URL immediately (outside component, at module level)
setBaseUrl(BASE_URL);

const TOKEN_KEY = 'serverpilot_jwt';
const SETUP_KEY = 'serverpilot_setup_done';

interface AuthContextType {
  isSetupDone: boolean;
  isAuthenticated: boolean;
  token: string | null;
  isLoading: boolean;
  setup: (password: string) => Promise<void>;
  login: (password: string) => Promise<void>;
  loginWithBiometrics: () => Promise<boolean>;
  logout: () => Promise<void>;
  isBiometricAvailable: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [isSetupDone, setIsSetupDone] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isBiometricAvailable, setIsBiometricAvailable] = useState(false);

  useEffect(() => {
    initAuth();
  }, []);

  const initAuth = async () => {
    try {
      // Check biometric availability
      if (Platform.OS !== 'web') {
        const [hasHw, isEnrolled] = await Promise.all([
          LocalAuthentication.hasHardwareAsync(),
          LocalAuthentication.isEnrolledAsync(),
        ]);
        setIsBiometricAvailable(hasHw && isEnrolled);
      }

      // Check setup status
      const setupDone = await AsyncStorage.getItem(SETUP_KEY);
      if (setupDone === 'true') {
        setIsSetupDone(true);
        // Restore token from secure store
        const stored = Platform.OS === 'web'
          ? await SecureStore.getItemAsync(TOKEN_KEY)
          : await SecureStore.getItemAsync(TOKEN_KEY);
        if (stored) {
          setToken(stored);
          setAuthTokenGetter(() => stored);
        }
      }
    } catch (e) {
      console.warn('Auth init error:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const persistToken = async (t: string) => {
    await SecureStore.setItemAsync(TOKEN_KEY, t);
    setToken(t);
    setAuthTokenGetter(() => t);
  };

  const setup = useCallback(async (password: string) => {
    const resp = await fetch(`${BASE_URL}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (!resp.ok) {
      const err = await resp.json();
      throw new Error(err.error ?? 'Setup failed');
    }
    const data = await resp.json();
    await AsyncStorage.setItem(SETUP_KEY, 'true');
    setIsSetupDone(true);
    await persistToken(data.token);
  }, []);

  const login = useCallback(async (password: string) => {
    const resp = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (!resp.ok) {
      const err = await resp.json();
      throw new Error(err.error ?? 'Login failed');
    }
    const data = await resp.json();
    await persistToken(data.token);
  }, []);

  const loginWithBiometrics = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'web') return false;
    const storedToken = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!storedToken) return false;

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Authenticate to access ServerPilot',
      disableDeviceFallback: false,
      cancelLabel: 'Use Password',
    });

    if (result.success) {
      setToken(storedToken);
      setAuthTokenGetter(() => storedToken);
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setToken(null);
    setAuthTokenGetter(() => null);
  }, []);

  return (
    <AuthContext.Provider value={{
      isSetupDone,
      isAuthenticated: !!token,
      token,
      isLoading,
      setup,
      login,
      loginWithBiometrics,
      logout,
      isBiometricAvailable,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
