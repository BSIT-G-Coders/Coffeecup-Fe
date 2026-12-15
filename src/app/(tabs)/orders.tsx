import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StateView } from '@/components/StateView';
import { StatusBadge } from '@/components/StatusBadge';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { ApiError, orderApi } from '@/lib/api';
import {
  formatCents,
  formatPrice,
  ORDER_STATUS_META,
  ORDER_STEPS,
} from '@/lib/core';
import {
  filterOrdersByQuery,
  formatOrderRelativeTime,
  getOrderStats,
} from '@/lib/orders';
import type { Order, OrderStatus } from '@/lib/types';

const FILTER_OPTIONS: { label: string; value: OrderStatus | undefined }[] = [
  { label: 'All', value: undefined },
  { label: 'Pending', value: 'pending' },
  { label: 'Preparing', value: 'preparing' },
  { label: 'Ready', value: 'ready' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
];

export default function OrdersScreen() {
  const { token, user, isLoading: authLoading } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | undefined>(
    undefined
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(
    async (isRefresh = false) => {
      if (!token) {
        setOrders([]);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const res = await orderApi.listMine(token, statusFilter);
        setOrders(res.data);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load your orders.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, statusFilter]
  );

  useFocusEffect(
    useCallback(() => {
      fetchOrders();
    }, [fetchOrders])
  );

  const stats = useMemo(() => getOrderStats(orders), [orders]);
  const visibleOrders = useMemo(
    () => filterOrdersByQuery(orders, searchQuery),
    [orders, searchQuery]
  );

  if (!authLoading && !user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.title}>Your Orders</Text>
        </View>
        <View style={styles.center}>
          <StateView
            icon="receipt-outline"
            title="Track your coffee orders"
            message="Sign in to view your active brews, pickup status, and order history."
            actionLabel="Sign In"
            onAction={() => router.push('/auth')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const renderOrder = ({ item }: { item: Order }) => {
    const items = item.items ?? [];
    const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const preview = items
      .slice(0, 2)
      .map((i) => `${i.quantity}× ${i.product_name}`)
      .join(', ');
    const extraCount = items.length > 2 ? ` +${items.length - 2} more` : '';
    const stepIndex = ORDER_STATUS_META[item.status].stepIndex;
    const placedAgo = formatOrderRelativeTime(item.created_at);

    return (
      <Pressable
        onPress={() =>
          router.push({
            pathname: '/orders/[id]',
            params: { id: String(item.id) },
          })
        }
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        <View style={styles.cardTop}>
          <View style={styles.shopMeta}>
            <Text style={styles.shopName} numberOfLines={1}>
              {item.coffee_shop?.name ?? 'Coffee Shop'}
            </Text>
            <Text style={styles.orderNum}>
              {item.order_number}
              {placedAgo ? ` · ${placedAgo}` : ''}
            </Text>
          </View>
          <StatusBadge status={item.status} />
        </View>

        <Text style={styles.itemsPreview} numberOfLines={2}>
          {preview}
          {extraCount}
        </Text>

        {stepIndex >= 0 && stepIndex < 3 ? (
          <View style={styles.progressBarRow}>
            {ORDER_STEPS.map((step, idx) => (
              <View
                key={step.key}
                style={[
                  styles.progressDot,
                  idx <= stepIndex && styles.progressDotActive,
                ]}
              />
            ))}
          </View>
        ) : null}

        <View style={styles.cardFooter}>
          <View style={styles.footerLeft}>
            <Text style={styles.total}>{formatPrice(item.total_amount)}</Text>
            {itemCount > 0 ? (
              <Text style={styles.cupCount}>
                · {itemCount} {itemCount === 1 ? 'cup' : 'cups'}
              </Text>
            ) : null}
          </View>
          <View style={styles.trackLink}>
            <Text style={styles.trackText}>Track Order</Text>
            <Ionicons name="chevron-forward" size={14} color={Colors.primary} />
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Your Orders</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}>
        {FILTER_OPTIONS.map((opt) => {
          const active = statusFilter === opt.value;
          return (
            <Pressable
              key={opt.label}
              onPress={() => setStatusFilter(opt.value)}
              style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={17} color={Colors.inkSubtle} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by order #, shop, or drink..."
            placeholderTextColor={Colors.inkSubtle}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons
                name="close-circle"
                size={17}
                color={Colors.inkSubtle}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      {!loading && !error && orders.length > 0 ? (
        <View style={styles.statsStrip}>
          <View style={styles.statTile}>
            <Text style={styles.statVal}>{stats.activeCount}</Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={styles.statVal}>{stats.completedCount}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={styles.statVal} numberOfLines={1}>
              {formatCents(stats.totalSpentCents)}
            </Text>
            <Text style={styles.statLabel}>Spent</Text>
          </View>
        </View>
      ) : null}

      <FlatList
        data={loading || error ? [] : visibleOrders}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderOrder}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchOrders(true)}
            tintColor={Colors.primary}
          />
        }
        ListEmptyComponent={
          loading ? (
            <StateView loading title="Loading orders..." />
          ) : error ? (
            <StateView
              icon="cloud-offline-outline"
              title="Could not load orders"
              message={error}
              actionLabel="Try again"
              onAction={() => fetchOrders()}
            />
          ) : searchQuery.trim() ? (
            <StateView
              icon="search-outline"
              title="No matching orders"
              message="Try a different order number, coffee shop, or drink."
              actionLabel="Clear search"
              onAction={() => setSearchQuery('')}
            />
          ) : (
            <StateView
              icon="cafe-outline"
              title={statusFilter ? 'No orders in this status' : 'No orders yet'}
              message={
                statusFilter
                  ? 'Try selecting All to view your other orders.'
                  : 'Visit a coffee shop from the feed to place your first order.'
              }
              actionLabel={statusFilter ? 'Show All' : 'Browse Feed'}
              onAction={() =>
                statusFilter
                  ? setStatusFilter(undefined)
                  : router.replace('/')
              }
            />
          )
        }
      />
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
  filterScroll: {
    maxHeight: 46,
  },
  filterRow: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
    alignItems: 'center',
    paddingBottom: Spacing.sm,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  chipTextActive: {
    color: Colors.white,
  },
  searchWrap: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.ink,
    paddingVertical: 0,
  },
  statsStrip: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  statTile: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  statVal: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.ink,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.inkSubtle,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: 40,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
    ...Shadow.card,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  shopMeta: {
    flex: 1,
    gap: 2,
  },
  shopName: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.ink,
  },
  orderNum: {
    fontSize: 12,
    color: Colors.inkSubtle,
  },
  itemsPreview: {
    fontSize: 13,
    color: Colors.inkMuted,
  },
  progressBarRow: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 4,
  },
  progressDot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
  progressDotActive: {
    backgroundColor: Colors.primary,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  total: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.ink,
  },
  cupCount: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkSubtle,
  },
  trackLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  trackText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  pressed: {
    opacity: 0.9,
  },
});
