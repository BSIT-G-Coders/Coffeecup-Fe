import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StateView } from '@/components/StateView';
import { StatusBadge } from '@/components/StatusBadge';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { ApiError, orderApi } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { formatPrice, ORDER_STATUS_META, ORDER_STEPS } from '@/lib/core';
import type { Order } from '@/lib/types';

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = Number(id);
  const { token, user } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(
    async (isRefresh = false) => {
      if (!token || !Number.isFinite(orderId) || orderId <= 0) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else if (!order) {
        setLoading(true);
      }
      setError(null);

      try {
        const data = await orderApi.getOne(token, orderId);
        setOrder(data);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load order details.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [token, orderId]
  );

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  // shortcut: polls every 15s for status updates; replace with WebSockets/Echo when scaling.
  useEffect(() => {
    if (!order || order.status === 'completed' || order.status === 'cancelled') {
      return;
    }

    const interval = setInterval(() => {
      loadOrder(true);
    }, 15000);

    return () => clearInterval(interval);
  }, [order, loadOrder]);

  const handleCancel = async () => {
    if (!token || !order) {
      return;
    }

    const ok = await confirmAction(
      'Cancel this order?',
      'Pending orders can be cancelled before the barista starts preparing.',
      'Cancel Order',
      true
    );
    if (!ok) {
      return;
    }

    setCancelling(true);
    setError(null);
    try {
      const updated = await orderApi.cancel(token, order.id);
      setOrder(updated);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not cancel this order.'
      );
    } finally {
      setCancelling(false);
    }
  };

  if (!token) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StateView
          icon="lock-closed-outline"
          title="Sign in required"
          message="Sign in to track this order."
          actionLabel="Sign In"
          onAction={() => router.replace('/auth')}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={20} color={Colors.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>Order Tracker</Text>
        <Pressable onPress={() => loadOrder(true)} style={styles.iconBtn}>
          <Ionicons name="refresh" size={18} color={Colors.ink} />
        </Pressable>
      </View>

      {loading ? (
        <StateView loading title="Fetching order status..." />
      ) : error && !order ? (
        <StateView
          icon="alert-circle-outline"
          title="Could not load order"
          message={error}
          actionLabel="Try again"
          onAction={() => loadOrder()}
        />
      ) : order ? (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadOrder(true)}
              tintColor={Colors.primary}
            />
          }>
          <View style={styles.card}>
            <View style={styles.orderHeaderRow}>
              <View>
                <Text style={styles.orderNumber}>{order.order_number}</Text>
                <Text style={styles.statusSubtitle}>
                  {ORDER_STATUS_META[order.status].subtitle}
                </Text>
              </View>
              <StatusBadge status={order.status} />
            </View>

            {order.status === 'cancelled' ? (
              <View style={styles.cancelledBanner}>
                <Ionicons
                  name="close-circle-outline"
                  size={18}
                  color={Colors.danger}
                />
                <Text style={styles.cancelledText}>
                  This order has been cancelled.
                </Text>
              </View>
            ) : (
              <View style={styles.stepperWrap}>
                {ORDER_STEPS.map((step, index) => {
                  const activeIdx = ORDER_STATUS_META[order.status].stepIndex;
                  const reached = index <= activeIdx;
                  const isCurrent = index === activeIdx;

                  return (
                    <View key={step.key} style={styles.stepItem}>
                      <View
                        style={[
                          styles.stepCircle,
                          reached && styles.stepCircleReached,
                          isCurrent && styles.stepCircleCurrent,
                        ]}>
                        <Ionicons
                          name={reached ? 'checkmark' : 'ellipse-outline'}
                          size={13}
                          color={reached ? Colors.white : Colors.inkSubtle}
                        />
                      </View>
                      <Text
                        style={[
                          styles.stepLabel,
                          reached && styles.stepLabelReached,
                        ]}>
                        {step.label}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {order.coffee_shop ? (
            <Pressable
              onPress={() => {
                if (order.coffee_shop) {
                  router.push({
                    pathname: '/shop/[id]',
                    params: { id: String(order.coffee_shop.id) },
                  });
                }
              }}
              style={({ pressed }) => [styles.shopCard, pressed && styles.pressed]}>
              <View style={styles.shopLeft}>
                <Ionicons
                  name="storefront-outline"
                  size={20}
                  color={Colors.primary}
                />
                <View style={styles.shopInfo}>
                  <Text style={styles.shopName}>{order.coffee_shop.name}</Text>
                  <Text style={styles.shopAddr}>
                    {order.coffee_shop.address}, {order.coffee_shop.city}
                  </Text>
                </View>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={Colors.inkSubtle}
              />
            </Pressable>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Order Receipt</Text>
            {(order.items ?? []).map((item) => (
              <View key={item.id} style={styles.receiptRow}>
                <View style={styles.receiptLeft}>
                  <Text style={styles.qtyBadge}>{item.quantity}×</Text>
                  <View>
                    <Text style={styles.itemName}>{item.product_name}</Text>
                    <Text style={styles.unitPrice}>
                      {formatPrice(item.unit_price)} each
                    </Text>
                  </View>
                </View>
                <Text style={styles.subtotal}>{formatPrice(item.subtotal)}</Text>
              </View>
            ))}

            {order.notes ? (
              <View style={styles.notesBox}>
                <Text style={styles.notesLabel}>Notes:</Text>
                <Text style={styles.notesVal}>{order.notes}</Text>
              </View>
            ) : null}

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalVal}>
                {formatPrice(order.total_amount)}
              </Text>
            </View>
          </View>

          {error ? (
            <Text style={styles.inlineError}>{error}</Text>
          ) : null}

          {order.status === 'pending' && user?.id === order.user_id ? (
            <Pressable
              disabled={cancelling}
              onPress={handleCancel}
              style={({ pressed }) => [
                styles.cancelBtn,
                pressed && styles.pressed,
              ]}>
              {cancelling ? (
                <ActivityIndicator color={Colors.danger} />
              ) : (
                <Text style={styles.cancelBtnText}>Cancel Order</Text>
              )}
            </Pressable>
          ) : null}
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.ink,
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 40,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.md,
    ...Shadow.card,
  },
  orderHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  orderNumber: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.ink,
  },
  statusSubtitle: {
    fontSize: 13,
    color: Colors.inkMuted,
    marginTop: 4,
    maxWidth: 220,
  },
  cancelledBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceDanger,
    padding: Spacing.sm,
    borderRadius: Radius.sm,
  },
  cancelledText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.danger,
  },
  stepperWrap: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
  },
  stepItem: {
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.surfaceSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleReached: {
    backgroundColor: Colors.sage,
  },
  stepCircleCurrent: {
    backgroundColor: Colors.primary,
  },
  stepLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.inkSubtle,
  },
  stepLabelReached: {
    color: Colors.ink,
    fontWeight: '700',
  },
  shopCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  shopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    flex: 1,
  },
  shopInfo: {
    flex: 1,
    gap: 2,
  },
  shopName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.ink,
  },
  shopAddr: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.ink,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  receiptLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  qtyBadge: {
    backgroundColor: Colors.surfaceSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    fontSize: 12,
    fontWeight: '800',
    color: Colors.ink,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.ink,
  },
  unitPrice: {
    fontSize: 12,
    color: Colors.inkSubtle,
  },
  subtotal: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.ink,
  },
  notesBox: {
    backgroundColor: Colors.bg,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    gap: 2,
  },
  notesLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  notesVal: {
    fontSize: 13,
    color: Colors.ink,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.ink,
  },
  totalVal: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.primary,
  },
  inlineError: {
    color: Colors.danger,
    fontSize: 13,
    textAlign: 'center',
  },
  cancelBtn: {
    borderWidth: 1.5,
    borderColor: Colors.danger,
    borderRadius: Radius.pill,
    paddingVertical: 13,
    alignItems: 'center',
    backgroundColor: Colors.surface,
  },
  cancelBtnText: {
    color: Colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});
