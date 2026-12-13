import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Colors, Spacing } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, token, isLoading } = useAuth();
  const isAuthenticated = Boolean(user && token);

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isLoading]);

  if (isLoading) {
    return (
      <View style={styles.bootContainer}>
        <StatusBar style="dark" />
        <View style={styles.bootBadge}>
          <Ionicons name="cafe" size={28} color={Colors.white} />
        </View>
        <Text style={styles.bootTitle}>Cofecup</Text>
        <ActivityIndicator size="small" color={Colors.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.bg },
        }}>
        <Stack.Protected guard={!isAuthenticated} redirectTo="/">
          <Stack.Screen name="auth" />
        </Stack.Protected>

        <Stack.Protected guard={isAuthenticated} redirectTo="/auth">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="shop/[id]" />
          <Stack.Screen name="cart" />
          <Stack.Screen name="orders/[id]" />
          <Stack.Screen name="shop-form" options={{ presentation: 'modal' }} />
          <Stack.Screen name="product-form" options={{ presentation: 'modal' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <CartProvider>
          <RootNavigator />
        </CartProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bootContainer: {
    flex: 1,
    backgroundColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  bootBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bootTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.ink,
  },
});
