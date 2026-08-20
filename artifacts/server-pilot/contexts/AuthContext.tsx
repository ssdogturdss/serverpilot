import React, { createContext, useContext } from 'react';
import { setBaseUrl, setAuthTokenGetter } from '@workspace/api-client-react';

// Normalize the API origin: strip any trailing slash.
// Native builds should set EXPO_PUBLIC_API_URL (e.g. https://your-server.example.com).
// On the web, a co-hosted deployment can use its own origin without an extra
// build variable. During Expo's server-side web render there is no browser
// origin yet, so defer that resolution rather than crashing the render.
function resolveApiOrigin(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL ?? '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (trimmed) return trimmed;

  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin;
  }

  return '';
}

export const API_BASE_URL = resolveApiOrigin();

// Set base URL immediately (outside component, at module level)
setBaseUrl(API_BASE_URL);
setAuthTokenGetter(null);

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
  return (
    <AuthContext.Provider value={{
      isSetupDone: true,
      isAuthenticated: true,
      token: null,
      isLoading: false,
      setup: async () => {},
      login: async () => {},
      loginWithBiometrics: async () => false,
      logout: async () => {},
      isBiometricAvailable: false,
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
