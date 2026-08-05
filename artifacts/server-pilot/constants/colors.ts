/**
 * ServerPilot design tokens — dark server/terminal aesthetic.
 * Both light and dark use the same deep-navy theme for brand consistency.
 */

const darkTheme = {
  // Legacy aliases
  text: '#E2E8F0',
  tint: '#22D3EE',

  // Surfaces
  background: '#080C16',
  foreground: '#E2E8F0',

  // Cards / panels
  card: '#0F1629',
  cardForeground: '#E2E8F0',

  // Primary — electric cyan
  primary: '#22D3EE',
  primaryForeground: '#080C16',

  // Secondary — muted navy
  secondary: '#1A2540',
  secondaryForeground: '#94A3B8',

  // Muted
  muted: '#1A2540',
  mutedForeground: '#64748B',

  // Accent — terminal green
  accent: '#10B981',
  accentForeground: '#080C16',

  // Warning
  warning: '#F59E0B',
  warningForeground: '#080C16',

  // Destructive
  destructive: '#EF4444',
  destructiveForeground: '#FFFFFF',

  // Borders & inputs
  border: '#1E2D4A',
  input: '#1A2540',

  // Terminal colors
  terminalBg: '#050810',
  terminalText: '#22D3EE',
  terminalSuccess: '#10B981',
  terminalError: '#EF4444',
  terminalPrompt: '#F59E0B',
};

const colors = {
  light: darkTheme,
  dark: darkTheme,
  radius: 12,
};

export default colors;
