import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../apps/mobile/src/features/auth/AuthContext';

export default function IndexRoute() {
  const { isLoading, isSignedIn } = useAuth();
  if (isLoading) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#658746" /></View>;
  return <Redirect href={isSignedIn ? '/(tabs)' : '/(auth)/login'} />;
}
