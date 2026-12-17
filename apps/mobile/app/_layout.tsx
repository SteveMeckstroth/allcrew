import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { configurePurchases } from '@/src/purchases/entitlements';
import { tokens } from '@/src/theme/tokens';

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  useEffect(() => {
    void configurePurchases(process.env.EXPO_PUBLIC_REVENUECAT_API_KEY);
  }, []);

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: tokens.color.background },
          headerTintColor: tokens.color.text,
          headerTitleStyle: { fontSize: tokens.font.section, fontWeight: '800', color: tokens.color.text },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: tokens.color.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="paywall" options={{ title: 'AllCrew Pro', presentation: 'modal' }} />
      </Stack>
    </>
  );
}
