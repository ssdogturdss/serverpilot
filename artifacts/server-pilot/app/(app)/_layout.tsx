import { Stack } from 'expo-router';
import { useColors } from '@/hooks/useColors';

export default function AppLayout() {
  const colors = useColors();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="servers"
        options={{
          presentation: 'modal',
          headerShown: true,
          title: 'Servers',
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.foreground,
        }}
      />
      <Stack.Screen
        name="server-add"
        options={{
          presentation: 'modal',
          headerShown: true,
          title: 'Add Server',
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.foreground,
        }}
      />
      <Stack.Screen
        name="monitoring"
        options={{
          headerShown: true,
          title: 'Monitoring',
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.foreground,
        }}
      />
      <Stack.Screen
        name="settings"
        options={{
          headerShown: true,
          title: 'Settings',
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.foreground,
        }}
      />
    </Stack>
  );
}
