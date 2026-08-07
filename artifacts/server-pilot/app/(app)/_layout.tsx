import { Stack, Redirect } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';

export default function AppLayout() {
  const colors = useColors();
  const { isAuthenticated, isLoading } = useAuth();

  // Show spinner while auth state is being restored (e.g. on page reload)
  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  // Redirect at render time — avoids the useEffect race where the layout
  // mounts briefly before the new auth state from setup() has propagated.
  if (!isAuthenticated) {
    return <Redirect href="/(auth)/" />;
  }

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
