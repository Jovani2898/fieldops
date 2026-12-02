import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SQLiteProvider } from 'expo-sqlite';
import { Suspense } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { initializeDatabase } from '../apps/mobile/src/features/jobs/repository';
import { AuthProvider } from '../apps/mobile/src/features/auth/AuthContext';
import { ToastProvider } from '../apps/mobile/src/components/ToastProvider';

export default function RootLayout() {
  return (
    <Suspense fallback={<View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F6F2' }}><ActivityIndicator color="#658746" /></View>}>
      <SQLiteProvider databaseName="fieldops.db" onInit={initializeDatabase} useSuspense>
        <ToastProvider>
          <AuthProvider>
            <StatusBar style="dark" />
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F4F6F2' } }}>
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="jobs/[id]" options={{ presentation: 'card' }} />
              <Stack.Screen name="jobs/scan" options={{ presentation: 'card' }} />
              <Stack.Screen name="profile/edit" options={{ presentation: 'card' }} />
            </Stack>
          </AuthProvider>
        </ToastProvider>
      </SQLiteProvider>
    </Suspense>
  );
}
