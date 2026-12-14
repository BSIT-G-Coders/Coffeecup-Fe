import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Linking,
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
import { Colors, Fonts, Radius, Shadow, Spacing } from '@/constants/theme';
import { useCart } from '@/context/CartContext';
import { ApiError, feedApi } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import { formatCents, formatPrice, getShopInitials } from '@/lib/core';
import {
  buildContactUrl,
  filterAndSortProducts,
  type MenuSortOption,
} from '@/lib/discovery';
import type { CoffeeShop, Product } from '@/lib/types';

const MENU_SORT_OPTIONS: readonly { key: MenuSortOption; label: string }[] = [
  { key: 'featured', label: 'Featured' },
  { key: 'price_asc', label: 'Price: Low–High' },
  { key: 'price_desc', label: 'Price: High–Low' },
  { key: 'name_asc', label: 'A–Z' },
];

export default function ShopScreen() {
  const { id, highlight } = useLocalSearchParams<{
    id: string;
    highlight?: string;
  }>();
  const shopId = Number(id);
  const highlightedProductId = highlight ? Number(highlight) : null;

  const {
    cart,
    itemCount,
    subtotalCents,
    addItem,
    replaceCartWithItem,
    setQuantity,
    getItemQuantity,
  } = useCart();

  const [shop, setShop] = useState<CoffeeShop | null>(null);
  const [menuQuery, setMenuQuery] = useState('');
  const [menuSort, setMenuSort] = useState<MenuSortOption>('featured');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadShop = useCallback(
    async (isRefresh = false) => {
      if (!Number.isFinite(shopId) || shopId <= 0) {
        setError('Invalid coffee shop.');
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const data = await feedApi.getShop(shopId);
        setShop(data);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load this coffee shop.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [shopId]
  );

  useEffect(() => {
    loadShop();
  }, [loadShop]);

  const products = useMemo(() => shop?.products ?? [], [shop]);
  const filteredProducts = useMemo(
    () => filterAndSortProducts(products, menuQuery, menuSort),
    [menuQuery, menuSort, products]
  );

  const openContactLink = (
    kind: 'phone' | 'email' | 'website',
    rawValue: string | null | undefined
  ) => {
    const url = buildContactUrl(kind, rawValue);
    if (!url) {
      return;
    }
    Linking.openURL(url).catch(() => {});
  };

  const handleAddProduct = async (product: Product) => {
    if (!shop) {
      return;
    }
    if (cart.shopId !== null && cart.shopId !== shop.id && cart.items.length > 0) {
      const confirmed = await confirmAction(
        'Start a new cart?',
        `Your cart currently has items from ${cart.shopName}. Clear it and add ${product.name} from ${shop.name}?`,
        'Switch Shop'
      );
      if (!confirmed) {
        return;
      }
      replaceCartWithItem(shop.id, shop.name, product);
      return;
    }

    addItem(shop.id, shop.name, product);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StateView loading title="Loading coffee shop..." />
      </SafeAreaView>
    );
  }

  if (error || !shop) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.errorHeader}>
          <Pressable onPress={() => router.back()} style={styles.circleBtn}>
            <Ionicons name="arrow-back" size={20} color={Colors.ink} />
          </Pressable>
        </View>
        <StateView
          icon="alert-circle-outline"
          title="Could not open shop"
          message={error ?? 'Shop not found.'}
          actionLabel="Try again"
          onAction={() => loadShop()}
          secondaryLabel="Back to feed"
          onSecondaryAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  const showFloatingCart = itemCount > 0 && cart.shopId === shop.id;

  const renderHeader = () => (
    <View>
      <View style={styles.heroWrap}>
        <CoffeeImage
          uri={shop.image_url}
          label={shop.name}
          style={styles.heroImage}
        />
        <SafeAreaView edges={['top']} style={styles.heroNav}>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [styles.circleBtn, pressed && styles.pressed]}>
            <Ionicons name="chevron-back" size={20} color={Colors.ink} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/cart')}
            style={({ pressed }) => [styles.circleBtn, pressed && styles.pressed]}>
            <Ionicons name="bag-handle-outline" size={19} color={Colors.ink} />
            {itemCount > 0 ? (
              <View style={styles.cartDot}>
                <Text style={styles.cartDotText}>{itemCount}</Text>
              </View>
            ) : null}
          </Pressable>
        </SafeAreaView>
      </View>

      <View style={styles.sheet}>
        <View style={styles.crestBadge}>
          <Text style={styles.crestText}>{getShopInitials(shop.name)}</Text>
        </View>

        <View style={styles.titleRow}>
          <View style={styles.titleMeta}>
            <Text style={styles.shopName}>{shop.name}</Text>
            <Text style={styles.locationLine}>
              {shop.city} · {shop.address}
            </Text>
          </View>
          <View style={styles.openPill}>
            <Ionicons name="sparkles" size={12} color={Colors.white} />
            <Text style={styles.openPillText}>Open</Text>
          </View>
        </View>

        <Text style={styles.description}>{shop.description}</Text>

        {shop.phone || shop.email || shop.website ? (
          <View style={styles.contactRow}>
            {shop.phone ? (
              <Pressable
                onPress={() => openContactLink('phone', shop.phone)}
                style={({ pressed }) => [
                  styles.contactChip,
                  pressed && styles.pressed,
                ]}>
                <Ionicons name="call-outline" size={13} color={Colors.primary} />
                <Text style={styles.contactText}>{shop.phone}</Text>
              </Pressable>
            ) : null}
            {shop.email ? (
              <Pressable
                onPress={() => openContactLink('email', shop.email)}
                style={({ pressed }) => [
                  styles.contactChip,
                  pressed && styles.pressed,
                ]}>
                <Ionicons name="mail-outline" size={13} color={Colors.primary} />
                <Text style={styles.contactText}>{shop.email}</Text>
              </Pressable>
            ) : null}
            {shop.website ? (
              <Pressable
                onPress={() => openContactLink('website', shop.website)}
                style={({ pressed }) => [
                  styles.contactChip,
                  pressed && styles.pressed,
                ]}>
                <Ionicons name="globe-outline" size={13} color={Colors.primary} />
                <Text style={styles.contactText} numberOfLines={1}>
                  {shop.website}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={styles.dashedStrip}>
          <Ionicons name="flash-outline" size={18} color={Colors.primary} />
          <View style={styles.dashedBody}>
            <Text style={styles.dashedTitle}>Brewed Fresh to Order</Text>
            <Text style={styles.dashedSub}>
              Order ahead from the menu and track live barista progress.
            </Text>
          </View>
        </View>

        <View style={styles.menuHeaderRow}>
          <View>
            <Text style={styles.menuHeading}>Menu</Text>
            <Text style={styles.menuSubheading}>
              {products.length} {products.length === 1 ? 'selection' : 'selections'}
            </Text>
          </View>
        </View>

        {products.length > 2 ? (
          <View style={styles.menuSearch}>
            <Ionicons name="search-outline" size={16} color={Colors.inkSubtle} />
            <TextInput
              value={menuQuery}
              onChangeText={setMenuQuery}
              placeholder="Filter drinks or pastries..."
              placeholderTextColor={Colors.inkSubtle}
              style={styles.menuSearchInput}
            />
            {menuQuery ? (
              <Pressable onPress={() => setMenuQuery('')}>
                <Ionicons name="close-circle" size={16} color={Colors.inkSubtle} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {products.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.menuSortRow}>
            {MENU_SORT_OPTIONS.map((option) => {
              const active = menuSort === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setMenuSort(option.key)}
                  style={[
                    styles.menuSortChip,
                    active && styles.menuSortChipActive,
                  ]}>
                  <Text
                    style={[
                      styles.menuSortText,
                      active && styles.menuSortTextActive,
                    ]}>
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );

  const renderProduct = ({ item }: { item: Product }) => {
    const qty = cart.shopId === shop.id ? getItemQuantity(item.id) : 0;
    const isHighlighted = highlightedProductId === item.id;

    return (
      <View
        style={[
          styles.productRow,
          isHighlighted && styles.productRowHighlighted,
        ]}>
        <CoffeeImage
          uri={item.image_url}
          icon="water-outline"
          style={styles.productImage}
        />

        <View style={styles.productBody}>
          {isHighlighted ? (
            <View style={styles.selectedBadge}>
              <Ionicons name="sparkles" size={11} color={Colors.primary} />
              <Text style={styles.selectedBadgeText}>Selected</Text>
            </View>
          ) : null}
          <Text style={styles.productName}>{item.name}</Text>
          {item.description ? (
            <Text style={styles.productDesc} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}
          <Text style={styles.productPrice}>{formatPrice(item.price)}</Text>
        </View>

        <View style={styles.productAction}>
          {qty > 0 ? (
            <View style={styles.stepper}>
              <Pressable
                onPress={() => setQuantity(item.id, qty - 1)}
                style={styles.stepperBtn}>
                <Ionicons name="remove" size={15} color={Colors.ink} />
              </Pressable>
              <Text style={styles.stepperQty}>{qty}</Text>
              <Pressable
                onPress={() => setQuantity(item.id, qty + 1)}
                style={styles.stepperBtn}>
                <Ionicons name="add" size={15} color={Colors.primary} />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() => handleAddProduct(item)}
              style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
              <Ionicons name="add" size={15} color={Colors.primary} />
              <Text style={styles.addBtnText}>Add</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.safeArea}>
      <FlatList
        data={filteredProducts}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderProduct}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={[
          styles.listContent,
          showFloatingCart && { paddingBottom: 104 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadShop(true)}
            tintColor={Colors.primary}
          />
        }
        ListEmptyComponent={
          <StateView
            icon="cafe-outline"
            title={menuQuery ? 'No matching items' : 'No menu items yet'}
            message={
              menuQuery
                ? 'Try clearing your menu search.'
                : 'This coffee shop has not added products yet.'
            }
            actionLabel={menuQuery ? 'Clear filter' : undefined}
            onAction={menuQuery ? () => setMenuQuery('') : undefined}
          />
        }
      />

      {showFloatingCart ? (
        <SafeAreaView edges={['bottom']} style={styles.stickyCartWrap}>
          <Pressable
            onPress={() => router.push('/cart')}
            style={({ pressed }) => [
              styles.stickyCartBar,
              pressed && styles.pressed,
            ]}>
            <View style={styles.stickyLeft}>
              <View style={styles.stickyCountBadge}>
                <Text style={styles.stickyCountText}>{itemCount}</Text>
              </View>
              <Text style={styles.stickySummary}>
                {formatCents(subtotalCents)}
              </Text>
            </View>
            <View style={styles.stickyRight}>
              <Text style={styles.stickyCta}>View Cart</Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.white} />
            </View>
          </Pressable>
        </SafeAreaView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  errorHeader: {
    padding: Spacing.lg,
  },
  listContent: {
    paddingBottom: 40,
  },
  heroWrap: {
    height: 230,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroNav: {
    position: 'absolute',
    top: 0,
    left: Spacing.lg,
    right: Spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.card,
  },
  cartDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  cartDotText: {
    color: Colors.white,
    fontSize: 10,
    fontWeight: '800',
  },
  sheet: {
    backgroundColor: Colors.bg,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    marginTop: -26,
    paddingHorizontal: Spacing.lg,
    paddingTop: 34,
    paddingBottom: Spacing.sm,
    gap: Spacing.md,
  },
  crestBadge: {
    position: 'absolute',
    top: -28,
    left: Spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primaryDark,
    borderWidth: 3,
    borderColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.card,
  },
  crestText: {
    color: Colors.white,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  titleMeta: {
    flex: 1,
    gap: 3,
  },
  shopName: {
    fontSize: 23,
    fontWeight: '800',
    color: Colors.ink,
  },
  locationLine: {
    fontSize: 13,
    color: Colors.inkMuted,
  },
  openPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.sage,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  openPillText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.inkMuted,
  },
  contactRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  contactChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  contactText: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  dashedStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceTint,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  dashedBody: {
    flex: 1,
    gap: 2,
  },
  dashedTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ink,
  },
  dashedSub: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  menuHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
  },
  menuHeading: {
    fontSize: 19,
    fontWeight: '800',
    color: Colors.ink,
  },
  menuSubheading: {
    fontSize: 12,
    fontFamily: Fonts?.serif,
    fontStyle: 'italic',
    color: Colors.inkSubtle,
  },
  menuSearch: {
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
    fontSize: 14,
    color: Colors.ink,
    paddingVertical: 0,
  },
  menuSortRow: {
    gap: Spacing.sm,
    paddingBottom: 2,
  },
  menuSortChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  menuSortChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  menuSortText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  menuSortTextActive: {
    color: Colors.white,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.surface,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadow.card,
  },
  productRowHighlighted: {
    borderColor: Colors.primary,
    backgroundColor: Colors.surfaceTint,
  },
  selectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  selectedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primary,
  },
  productImage: {
    width: 78,
    height: 78,
    borderRadius: Radius.sm,
  },
  productBody: {
    flex: 1,
    gap: 4,
  },
  productName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.ink,
  },
  productDesc: {
    fontSize: 12,
    lineHeight: 16,
    color: Colors.inkMuted,
  },
  productPrice: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primary,
    marginTop: 2,
  },
  productAction: {
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    backgroundColor: Colors.surfaceTint,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceSoft,
    borderRadius: Radius.pill,
    paddingHorizontal: 4,
    paddingVertical: 4,
    gap: 8,
  },
  stepperBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperQty: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.ink,
    minWidth: 14,
    textAlign: 'center',
  },
  stickyCartWrap: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    bottom: Spacing.sm,
  },
  stickyCartBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.primaryDark,
    borderRadius: Radius.pill,
    paddingVertical: 13,
    paddingHorizontal: Spacing.lg,
    ...Shadow.floating,
  },
  stickyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stickyCountBadge: {
    backgroundColor: Colors.primary,
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  stickyCountText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '800',
  },
  stickySummary: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  stickyRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stickyCta: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.86,
  },
});
