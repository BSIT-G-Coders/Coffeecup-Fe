import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CoffeeImage } from '@/components/CoffeeImage';
import { StateView } from '@/components/StateView';
import { StatusBadge } from '@/components/StatusBadge';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import {
  ApiError,
  productApi,
  shopApi,
  shopOrderApi,
} from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { formatCents, formatPrice, getNextOwnerStatus } from '@/lib/core';
import { getShopStudioMetrics, getStorefrontChecklist } from '@/lib/studio';
import type { CoffeeShop, Order, OrderStatus, Product } from '@/lib/types';

type StudioTab = 'products' | 'orders';

const ORDER_FILTERS: { label: string; value: OrderStatus | undefined }[] = [
  { label: 'All', value: undefined },
  { label: 'Pending', value: 'pending' },
  { label: 'Preparing', value: 'preparing' },
  { label: 'Ready', value: 'ready' },
  { label: 'Completed', value: 'completed' },
];

export default function MyShopScreen() {
  const { token, user, isLoading: authLoading } = useAuth();

  const [shops, setShops] = useState<CoffeeShop[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('products');
  const [orderFilter, setOrderFilter] = useState<OrderStatus | undefined>(
    undefined
  );

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [menuSearch, setMenuSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedShop = useMemo(
    () => shops.find((s) => s.id === selectedShopId) ?? shops[0] ?? null,
    [shops, selectedShopId]
  );

  const metrics = useMemo(
    () => getShopStudioMetrics(products, orders),
    [products, orders]
  );

  const checklist = useMemo(
    () =>
      selectedShop
        ? getStorefrontChecklist(selectedShop, products.length)
        : null,
    [selectedShop, products.length]
  );

  const filteredProducts = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) {
      return products;
    }
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q)
    );
  }, [menuSearch, products]);

  const loadShopDetails = useCallback(
    async (shopId: number, status?: OrderStatus) => {
      if (!token) {
        return;
      }
      const [prodRes, orderRes] = await Promise.all([
        productApi.listByShop(token, shopId),
        shopOrderApi.listForShop(token, shopId, status),
      ]);
      setProducts(prodRes.data);
      setOrders(orderRes.data);
    },
    [token]
  );

  const loadStudio = useCallback(
    async (isRefresh = false) => {
      if (!token) {
        setShops([]);
        setProducts([]);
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
        const res = await shopApi.listMine(token);
        setShops(res.data);

        if (res.data.length > 0) {
          const activeShop =
            res.data.find((s) => s.id === selectedShopId) ?? res.data[0];
          setSelectedShopId(activeShop.id);
          await loadShopDetails(activeShop.id, orderFilter);
        } else {
          setSelectedShopId(null);
          setProducts([]);
          setOrders([]);
        }
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load your coffee shop.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, selectedShopId, orderFilter, loadShopDetails]
  );

  useFocusEffect(
    useCallback(() => {
      loadStudio();
    }, [loadStudio])
  );

  const handleSelectShop = async (shop: CoffeeShop) => {
    setSelectedShopId(shop.id);
    setMenuSearch('');
    setError(null);
    try {
      await loadShopDetails(shop.id, orderFilter);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to switch shops.'
      );
    }
  };

  const handleOrderFilter = async (nextFilter: OrderStatus | undefined) => {
    setOrderFilter(nextFilter);
    if (!token || !selectedShop) {
      return;
    }
    try {
      const res = await shopOrderApi.listForShop(
        token,
        selectedShop.id,
        nextFilter
      );
      setOrders(res.data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to filter orders.'
      );
    }
  };

  const handleDeleteShop = async () => {
    if (!token || !selectedShop) {
      return;
    }
    const ok = await confirmAction(
      `Delete ${selectedShop.name}?`,
      'This removes the coffee shop and all of its products permanently.',
      'Delete Shop',
      true
    );
    if (!ok) {
      return;
    }

    setBusyId(`shop-${selectedShop.id}`);
    try {
      await shopApi.remove(token, selectedShop.id);
      setSelectedShopId(null);
      await loadStudio(true);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not delete shop.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!token || !selectedShop) {
      return;
    }
    const ok = await confirmAction(
      `Delete ${product.name}?`,
      'Existing order receipts keep a snapshot, but customers will no longer see it on your menu.',
      'Delete',
      true
    );
    if (!ok) {
      return;
    }

    setBusyId(`prod-${product.id}`);
    try {
      await productApi.remove(token, product.id);
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not delete product.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleOrderStatus = async (order: Order, nextStatus: OrderStatus) => {
    if (!token || !selectedShop) {
      return;
    }

    if (nextStatus === 'cancelled') {
      const ok = await confirmAction(
        `Cancel ${order.order_number}?`,
        'The customer will see this order as cancelled.',
        'Cancel Order',
        true
      );
      if (!ok) {
        return;
      }
    }

    setBusyId(`order-${order.id}`);
    setError(null);
    try {
      const updated = await shopOrderApi.updateStatus(
        token,
        selectedShop.id,
        order.id,
        nextStatus
      );
      setOrders((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row))
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not update order status.'
      );
    } finally {
      setBusyId(null);
    }
  };

  if (!authLoading && !user) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.title}>My Shop</Text>
        </View>
        <View style={styles.center}>
          <StateView
            icon="storefront-outline"
            title="Open your own coffee shop"
            message="Sign in to create your coffee shop, upload menu items with photos, and manage incoming orders."
            actionLabel="Sign In"
            onAction={() => router.push('/auth')}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>My Shop</Text>
        <Pressable
          onPress={() => router.push('/shop-form')}
          style={({ pressed }) => [styles.newShopBtn, pressed && styles.pressed]}>
          <Ionicons name="add" size={16} color={Colors.white} />
          <Text style={styles.newShopBtnText}>New Shop</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadStudio(true)}
            tintColor={Colors.primary}
          />
        }>
        {loading && shops.length === 0 ? (
          <StateView loading title="Loading your shop studio..." />
        ) : error && shops.length === 0 ? (
          <StateView
            icon="cloud-offline-outline"
            title="Could not load your studio"
            message={error}
            actionLabel="Try again"
            onAction={() => loadStudio()}
          />
        ) : shops.length === 0 ? (
          <StateView
            icon="storefront-outline"
            title="Launch your first coffee shop"
            message="Set up your storefront, upload a cover photo, and start adding drinks for customers to order."
            actionLabel="Create Coffee Shop"
            onAction={() => router.push('/shop-form')}
          />
        ) : selectedShop ? (
          <>
            {shops.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.shopSwitchRow}>
                {shops.map((shop) => {
                  const active = shop.id === selectedShop.id;
                  return (
                    <Pressable
                      key={shop.id}
                      onPress={() => handleSelectShop(shop)}
                      style={[
                        styles.shopPill,
                        active && styles.shopPillActive,
                      ]}>
                      <Text
                        style={[
                          styles.shopPillText,
                          active && styles.shopPillTextActive,
                        ]}>
                        {shop.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            <View style={styles.shopCard}>
              <CoffeeImage
                uri={selectedShop.image_url}
                label={selectedShop.name}
                style={styles.shopCover}
              />
              <View style={styles.shopBody}>
                <Text style={styles.shopName}>{selectedShop.name}</Text>
                <Text style={styles.shopLocation}>
                  {selectedShop.city} · {selectedShop.address}
                </Text>
                <View style={styles.shopActions}>
                  <Pressable
                    onPress={() =>
                      router.push(`/shop-form?shopId=${selectedShop.id}`)
                    }
                    style={styles.outlineBtn}>
                    <Ionicons
                      name="create-outline"
                      size={15}
                      color={Colors.ink}
                    />
                    <Text style={styles.outlineBtnText}>Edit Shop</Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      router.push({
                        pathname: '/shop/[id]',
                        params: { id: String(selectedShop.id) },
                      })
                    }
                    style={styles.outlineBtn}>
                    <Ionicons
                      name="eye-outline"
                      size={15}
                      color={Colors.ink}
                    />
                    <Text style={styles.outlineBtnText}>Preview</Text>
                  </Pressable>
                  <Pressable
                    disabled={busyId === `shop-${selectedShop.id}`}
                    onPress={handleDeleteShop}
                    style={[styles.outlineBtn, styles.dangerOutline]}>
                    <Ionicons
                      name="trash-outline"
                      size={15}
                      color={Colors.danger}
                    />
                  </Pressable>
                </View>
              </View>
            </View>

            {error ? <Text style={styles.inlineError}>{error}</Text> : null}

            <View style={styles.kpiStrip}>
              <View style={styles.kpiTile}>
                <Text style={styles.kpiVal}>{metrics.activeOrderCount}</Text>
                <Text style={styles.kpiLabel}>Active Queue</Text>
              </View>
              <View style={styles.kpiTile}>
                <Text style={styles.kpiVal} numberOfLines={1}>
                  {formatCents(metrics.revenueCents)}
                </Text>
                <Text style={styles.kpiLabel}>Sales</Text>
              </View>
              <View style={styles.kpiTile}>
                <Text style={styles.kpiVal} numberOfLines={1}>
                  {metrics.menuCount > 0
                    ? formatCents(metrics.averagePriceCents)
                    : '—'}
                </Text>
                <Text style={styles.kpiLabel}>Avg Price</Text>
              </View>
            </View>

            {checklist && checklist.percent < 100 ? (
              <Pressable
                onPress={() => {
                  const onlyMissingMenu =
                    checklist.missingLabels.length === 1 &&
                    checklist.missingLabels[0] === 'menu items';
                  router.push(
                    onlyMissingMenu
                      ? `/product-form?shopId=${selectedShop.id}`
                      : `/shop-form?shopId=${selectedShop.id}`
                  );
                }}
                style={({ pressed }) => [
                  styles.checklistCard,
                  pressed && styles.pressed,
                ]}>
                <View style={styles.checklistHeader}>
                  <Text style={styles.checklistTitle}>
                    Storefront {checklist.percent}% complete
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={Colors.primary}
                  />
                </View>
                <View style={styles.checklistTrack}>
                  <View
                    style={[
                      styles.checklistFill,
                      { width: `${checklist.percent}%` },
                    ]}
                  />
                </View>
                <Text style={styles.checklistHint}>
                  Add {checklist.missingLabels.join(', ')} to stand out
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.segmentWrap}>
              <Pressable
                onPress={() => setActiveTab('products')}
                style={[
                  styles.segmentBtn,
                  activeTab === 'products' && styles.segmentBtnActive,
                ]}>
                <Text
                  style={[
                    styles.segmentText,
                    activeTab === 'products' && styles.segmentTextActive,
                  ]}>
                  Menu ({products.length})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setActiveTab('orders')}
                style={[
                  styles.segmentBtn,
                  activeTab === 'orders' && styles.segmentBtnActive,
                ]}>
                <Text
                  style={[
                    styles.segmentText,
                    activeTab === 'orders' && styles.segmentTextActive,
                  ]}>
                  Orders ({orders.length})
                </Text>
              </Pressable>
            </View>

            {activeTab === 'products' ? (
              <View style={styles.sectionBlock}>
                <Pressable
                  onPress={() =>
                    router.push(`/product-form?shopId=${selectedShop.id}`)
                  }
                  style={({ pressed }) => [
                    styles.addProductBtn,
                    pressed && styles.pressed,
                  ]}>
                  <Ionicons
                    name="add-circle-outline"
                    size={18}
                    color={Colors.white}
                  />
                  <Text style={styles.addProductText}>Add Product</Text>
                </Pressable>

                {products.length > 2 ? (
                  <View style={styles.menuSearchBar}>
                    <Ionicons
                      name="search-outline"
                      size={16}
                      color={Colors.inkSubtle}
                    />
                    <TextInput
                      value={menuSearch}
                      onChangeText={setMenuSearch}
                      placeholder="Search your menu..."
                      placeholderTextColor={Colors.inkSubtle}
                      style={styles.menuSearchInput}
                      returnKeyType="search"
                    />
                    {menuSearch ? (
                      <Pressable onPress={() => setMenuSearch('')} hitSlop={8}>
                        <Ionicons
                          name="close-circle"
                          size={16}
                          color={Colors.inkSubtle}
                        />
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}

                {products.length === 0 ? (
                  <StateView
                    icon="cafe-outline"
                    title="No menu items yet"
                    message="Add drinks or pastries with photos so customers can order from your shop."
                    actionLabel="Add First Product"
                    onAction={() =>
                      router.push(`/product-form?shopId=${selectedShop.id}`)
                    }
                  />
                ) : filteredProducts.length === 0 ? (
                  <StateView
                    icon="search-outline"
                    title="No matching menu items"
                    message="Try a different drink or pastry name."
                    actionLabel="Clear search"
                    onAction={() => setMenuSearch('')}
                  />
                ) : (
                  filteredProducts.map((product) => (
                    <View key={product.id} style={styles.productRow}>
                      <CoffeeImage
                        uri={product.image_url}
                        icon="water-outline"
                        style={styles.productImage}
                      />
                      <View style={styles.productMeta}>
                        <Text style={styles.productName}>{product.name}</Text>
                        <Text style={styles.productPrice}>
                          {formatPrice(product.price)}
                        </Text>
                      </View>
                      <View style={styles.rowBtns}>
                        <Pressable
                          onPress={() =>
                            router.push(
                              `/product-form?shopId=${selectedShop.id}&productId=${product.id}`
                            )
                          }
                          style={styles.smallIconBtn}>
                          <Ionicons
                            name="create-outline"
                            size={17}
                            color={Colors.ink}
                          />
                        </Pressable>
                        <Pressable
                          disabled={busyId === `prod-${product.id}`}
                          onPress={() => handleDeleteProduct(product)}
                          style={styles.smallIconBtn}>
                          {busyId === `prod-${product.id}` ? (
                            <ActivityIndicator
                              size="small"
                              color={Colors.danger}
                            />
                          ) : (
                            <Ionicons
                              name="trash-outline"
                              size={17}
                              color={Colors.danger}
                            />
                          )}
                        </Pressable>
                      </View>
                    </View>
                  ))
                )}
              </View>
            ) : (
              <View style={styles.sectionBlock}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.orderFilters}>
                  {ORDER_FILTERS.map((opt) => {
                    const active = orderFilter === opt.value;
                    return (
                      <Pressable
                        key={opt.label}
                        onPress={() => handleOrderFilter(opt.value)}
                        style={[styles.chip, active && styles.chipActive]}>
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {orders.length === 0 ? (
                  <StateView
                    icon="receipt-outline"
                    title="No incoming orders"
                    message={
                      orderFilter
                        ? 'No orders match this status filter.'
                        : 'Customer orders placed for this shop will appear here.'
                    }
                  />
                ) : (
                  orders.map((order) => {
                    const next = getNextOwnerStatus(order.status);
                    const isBusy = busyId === `order-${order.id}`;
                    const canCancel =
                      order.status === 'pending' ||
                      order.status === 'preparing' ||
                      order.status === 'ready';

                    return (
                      <View key={order.id} style={styles.orderCard}>
                        <View style={styles.orderTop}>
                          <View>
                            <Text style={styles.orderNum}>
                              {order.order_number}
                            </Text>
                            <Text style={styles.customerName}>
                              {order.user?.name ?? 'Customer'}
                            </Text>
                          </View>
                          <StatusBadge status={order.status} />
                        </View>

                        <View style={styles.orderItemsList}>
                          {(order.items ?? []).map((item) => (
                            <Text key={item.id} style={styles.orderItemLine}>
                              {item.quantity}× {item.product_name} (
                              {formatPrice(item.subtotal)})
                            </Text>
                          ))}
                        </View>

                        {order.notes ? (
                          <Text style={styles.orderNotes}>
                            Note: {order.notes}
                          </Text>
                        ) : null}

                        <View style={styles.orderFooter}>
                          <Text style={styles.orderTotal}>
                            {formatPrice(order.total_amount)}
                          </Text>
                          <View style={styles.orderActions}>
                            {canCancel ? (
                              <Pressable
                                disabled={isBusy}
                                onPress={() =>
                                  handleOrderStatus(order, 'cancelled')
                                }
                                style={styles.cancelSmallBtn}>
                                <Text style={styles.cancelSmallText}>
                                  Cancel
                                </Text>
                              </Pressable>
                            ) : null}
                            {next ? (
                              <Pressable
                                disabled={isBusy}
                                onPress={() =>
                                  handleOrderStatus(order, next.status)
                                }
                                style={styles.advanceBtn}>
                                {isBusy ? (
                                  <ActivityIndicator
                                    size="small"
                                    color={Colors.white}
                                  />
                                ) : (
                                  <Text style={styles.advanceBtnText}>
                                    {next.label}
                                  </Text>
                                )}
                              </Pressable>
                            ) : null}
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            )}
          </>
        ) : null}
      </ScrollView>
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
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.ink,
  },
  newShopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  newShopBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 40,
    gap: Spacing.md,
  },
  shopSwitchRow: {
    gap: Spacing.sm,
  },
  shopPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  shopPillActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  shopPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  shopPillTextActive: {
    color: Colors.white,
  },
  shopCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    ...Shadow.card,
  },
  shopCover: {
    width: '100%',
    height: 136,
  },
  shopBody: {
    padding: Spacing.md,
    gap: 6,
  },
  shopName: {
    fontSize: 19,
    fontWeight: '800',
    color: Colors.ink,
  },
  shopLocation: {
    fontSize: 13,
    color: Colors.inkMuted,
  },
  shopActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: Colors.bg,
  },
  dangerOutline: {
    borderColor: Colors.surfaceDanger,
    backgroundColor: Colors.surfaceDanger,
  },
  outlineBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
  },
  inlineError: {
    fontSize: 13,
    color: Colors.danger,
  },
  kpiStrip: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  kpiTile: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  kpiVal: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.ink,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.inkSubtle,
  },
  checklistCard: {
    backgroundColor: Colors.surfaceTint,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.primary,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  checklistHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  checklistTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.ink,
  },
  checklistTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  checklistFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  checklistHint: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  menuSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  menuSearchInput: {
    flex: 1,
    fontSize: 13,
    color: Colors.ink,
    paddingVertical: 0,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceSoft,
    borderRadius: Radius.pill,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: Colors.surface,
    ...Shadow.card,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  segmentTextActive: {
    color: Colors.ink,
    fontWeight: '700',
  },
  sectionBlock: {
    gap: Spacing.md,
  },
  addProductBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingVertical: 12,
  },
  addProductText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.sm,
  },
  productImage: {
    width: 62,
    height: 62,
    borderRadius: Radius.sm,
  },
  productMeta: {
    flex: 1,
    gap: 3,
  },
  productName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.ink,
  },
  productPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  rowBtns: {
    flexDirection: 'row',
    gap: Spacing.xs,
  },
  smallIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderFilters: {
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: 13,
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
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  chipTextActive: {
    color: Colors.white,
  },
  orderCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    gap: Spacing.sm,
    ...Shadow.card,
  },
  orderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  orderNum: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.ink,
  },
  customerName: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  orderItemsList: {
    gap: 2,
  },
  orderItemLine: {
    fontSize: 13,
    color: Colors.ink,
  },
  orderNotes: {
    fontSize: 12,
    color: Colors.inkMuted,
    fontStyle: 'italic',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  orderTotal: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.ink,
  },
  orderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cancelSmallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.danger,
  },
  cancelSmallText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.danger,
  },
  advanceBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    backgroundColor: Colors.primary,
  },
  advanceBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
  },
  pressed: {
    opacity: 0.86,
  },
});
