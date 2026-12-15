import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StateView } from '@/components/StateView';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { confirmAction } from '@/lib/confirm';
import { getShopInitials } from '@/lib/core';

export default function ProfileScreen() {
  const { user, isLoading, signOut } = useAuth();
  const { itemCount, clearCart } = useCart();

  const handleSignOut = async () => {
    const confirmed = await confirmAction(
      'Sign out?',
      itemCount > 0
        ? `Signing out will also clear ${itemCount} ${itemCount === 1 ? 'item' : 'items'} in your cart.`
        : 'Are you sure you want to sign out of Cofecup?',
      'Sign Out',
      true
    );
    if (!confirmed) {
      return;
    }

    clearCart();
    await signOut();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Profile</Text>
      </View>

      {isLoading ? (
        <StateView loading title="Loading account..." />
      ) : !user ? (
        <View style={styles.center}>
          <StateView
            icon="person-outline"
            title="Sign in to Cofecup"
            message="Manage your orders, save your cart checkout, and open your own coffee shop."
            actionLabel="Sign In or Register"
            onAction={() => router.push('/auth')}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {getShopInitials(user.name)}
              </Text>
            </View>
            <View style={styles.userInfo}>
              <Text style={styles.name}>{user.name}</Text>
              <Text style={styles.email}>{user.email}</Text>
              <View style={styles.memberBadge}>
                <Text style={styles.memberBadgeText}>Cofecup Member</Text>
              </View>
            </View>
          </View>

          <View style={styles.menuCard}>
            <Pressable
              onPress={() => router.push('/(tabs)/orders')}
              style={styles.menuRow}>
              <View style={styles.menuLeft}>
                <Ionicons
                  name="receipt-outline"
                  size={20}
                  color={Colors.primary}
                />
                <Text style={styles.menuLabel}>Order History & Tracking</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={Colors.inkSubtle}
              />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => router.push('/(tabs)/my-shop')}
              style={styles.menuRow}>
              <View style={styles.menuLeft}>
                <Ionicons
                  name="storefront-outline"
                  size={20}
                  color={Colors.primary}
                />
                <Text style={styles.menuLabel}>My Coffee Shop Studio</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={Colors.inkSubtle}
              />
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={() => router.push('/cart')}
              style={styles.menuRow}>
              <View style={styles.menuLeft}>
                <Ionicons
                  name="bag-handle-outline"
                  size={20}
                  color={Colors.primary}
                />
                <Text style={styles.menuLabel}>Current Cart</Text>
              </View>
              <View style={styles.menuRight}>
                {itemCount > 0 ? (
                  <View style={styles.cartCountPill}>
                    <Text style={styles.cartCountText}>
                      {itemCount} {itemCount === 1 ? 'item' : 'items'}
                    </Text>
                  </View>
                ) : null}
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={Colors.inkSubtle}
                />
              </View>
            </Pressable>
          </View>

          <Pressable
            onPress={handleSignOut}
            style={({ pressed }) => [styles.signOutBtn, pressed && styles.pressed]}>
            <Ionicons
              name="log-out-outline"
              size={18}
              color={Colors.danger}
            />
            <Text style={styles.signOutText}>Sign Out</Text>
          </Pressable>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.ink,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    gap: Spacing.lg,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    ...Shadow.card,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: '800',
  },
  userInfo: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.ink,
  },
  email: {
    fontSize: 13,
    color: Colors.inkMuted,
  },
  memberBadge: {
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: Colors.surfaceTint,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  memberBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  menuCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 15,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  menuLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.ink,
  },
  menuRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  cartCountPill: {
    backgroundColor: Colors.surfaceTint,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  cartCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: 48,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingVertical: 14,
  },
  signOutText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.danger,
  },
  pressed: {
    opacity: 0.85,
  },
});
