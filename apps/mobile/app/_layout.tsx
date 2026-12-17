import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { AuthProvider, useAuth } from '@/src/context/AuthContext';
import { CrewProvider } from '@/src/context/CrewContext';
import { configurePurchases, identifyPurchases } from '@/src/purchases/entitlements';
import { tokens } from '@/src/theme/tokens';

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  return (
    <AuthProvider>
      <CrewProvider>
        <RootShell />
      </CrewProvider>
    </AuthProvider>
  );
}

function RootShell() {
  const { ready, user } = useAuth();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await configurePurchases(process.env.EXPO_PUBLIC_REVENUECAT_API_KEY);
      if (!cancelled && user) await identifyPurchases(user.id);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!ready) {
    return (
      <View style={styles.loading}>
        <StatusBar style="dark" />
        <Text accessibilityRole="header" style={styles.loadingTitle}>
          Loading AllCrew
        </Text>
      </View>
    );
  }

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
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="paywall" options={{ title: 'AllCrew Pro', presentation: 'modal' }} />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: tokens.color.background,
    justifyContent: 'center',
    padding: tokens.space.lg,
  },
  loadingTitle: {
    color: tokens.color.text,
    fontSize: tokens.font.title,
    fontWeight: '800',
  },
});
