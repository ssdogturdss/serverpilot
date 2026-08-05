import { Redirect } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useColors } from '@/hooks/useColors';

export default function Index() {
  const { isSetupDone, isAuthenticated, isLoading } = useAuth();
  const colors = useColors();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!isSetupDone) {
    return <Redirect href="/(auth)/setup" />;
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/" />;
  }

  return <Redirect href="/(app)/(tabs)/dashboard" />;
}
