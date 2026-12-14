import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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

import { CoffeeImage } from '@/components/CoffeeImage';
import { StateView } from '@/components/StateView';
import { Colors, Fonts, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { ApiError, feedApi } from '@/lib/api';
import { formatCents, formatPrice } from '@/lib/core';
import {
  getShopStartingPriceCents,
  hasMorePages,
  mergeUniqueShops,
  sortCoffeeShops,
  type ShopSortOption,
} from '@/lib/discovery';
import type { CoffeeShop } from '@/lib/types';

const SHOP_SORT_OPTIONS: readonly { key: ShopSortOption; label: string }[] = [
  { key: 'featured', label: 'Featured' },
  { key: 'most_items', label: 'Most Items' },
  { key: 'name_asc', label: 'A–Z' },
];

export default function FeedScreen() {
  const { user } = useAuth();
  const { itemCount, subtotalCents } = useCart();

  const [shops, setShops] = useState<CoffeeShop[]>([]);
  const [knownCities, setKnownCities] = useState<string[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [sortBy, setSortBy] = useState<ShopSortOption>('featured');
  const [currentPage, setCurrentPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [totalShops, setTotalShops] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchFeed = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      setLoadMoreError(null);

      try {
        const res = await feedApi.listShops({
          search: debouncedSearch || undefined,
          city: selectedCity || undefined,
          page: 1,
        });
        setShops(res.data);
        setCurrentPage(res.current_page ?? 1);
        setLastPage(res.last_page ?? 1);
        setTotalShops(res.total ?? res.data.length);

        if (!debouncedSearch && !selectedCity) {
          const unique = Array.from(
            new Set(res.data.map((s) => s.city.trim()).filter(Boolean))
          );
          setKnownCities(unique);
        }
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to load coffee shops right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedSearch, selectedCity]
  );

  const handleLoadMore = useCallback(async () => {
    if (
      loading ||
      refreshing ||
      loadingMore ||
      !hasMorePages(currentPage, lastPage)
    ) {
      return;
    }

    setLoadingMore(true);
    setLoadMoreError(null);

    try {
      const res = await feedApi.listShops({
        search: debouncedSearch || undefined,
        city: selectedCity || undefined,
        page: currentPage + 1,
      });

      setShops((prev) => mergeUniqueShops(prev, res.data));
      setCurrentPage(res.current_page ?? currentPage + 1);
      setLastPage(res.last_page ?? lastPage);
      setTotalShops((prevTotal) => res.total ?? prevTotal);

      if (!debouncedSearch && !selectedCity) {
        const incomingCities = res.data
          .map((s) => s.city.trim())
          .filter(Boolean);
        if (incomingCities.length > 0) {
          setKnownCities((prev) =>
            Array.from(new Set([...prev, ...incomingCities]))
          );
        }
      }
    } catch (err) {
      setLoadMoreError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load more coffee shops.'
      );
    } finally {
      setLoadingMore(false);
    }
  }, [
    currentPage,
    debouncedSearch,
    lastPage,
    loading,
    loadingMore,
    refreshing,
    selectedCity,
  ]);

  useFocusEffect(
    useCallback(() => {
      fetchFeed();
    }, [fetchFeed])
  );

  const cityChips = useMemo(() => {
    if (knownCities.length > 0) {
      return knownCities;
    }
    return Array.from(
      new Set(shops.map((s) => s.city.trim()).filter(Boolean))
    );
  }, [knownCities, shops]);

  const displayedShops = useMemo(
    () => sortCoffeeShops(shops, sortBy),
    [shops, sortBy]
  );

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedCity('');
    setSortBy('featured');
  };

  const hasActiveFilter = Boolean(debouncedSearch || selectedCity);
  const hasAnyResettableFilter = Boolean(
    debouncedSearch || selectedCity || sortBy !== 'featured'
  );

  const renderHeader = () => (
    <View style={styles.headerBlock}>
      <View style={styles.topBar}>
        <View>
          <Text style={styles.wordmark}>Cofecup</Text>
          <Text style={styles.greeting}>
            {user ? `Fresh brews for ${user.name.split(' ')[0]}` : 'Discover independent roasters'}
          </Text>
        </View>

        <Pressable
          onPress={() => router.push('/cart')}
          style={({ pressed }) => [
            styles.cartPill,
            itemCount === 0 && styles.cartPillEmpty,
            pressed && styles.pressed,
          ]}>
          <Ionicons
            name="bag-handle-outline"
            size={18}
            color={itemCount > 0 ? Colors.white : Colors.ink}
          />
          <Text
            style={[
              styles.cartPillText,
              itemCount === 0 && styles.cartPillTextEmpty,
            ]}>
            {itemCount > 0
              ? `${itemCount} · ${formatPrice(subtotalCents / 100)}`
              : 'Cart'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={Colors.inkSubtle} />
        <TextInput
          value={searchInput}
          onChangeText={setSearchInput}
          placeholder="Search coffee shops, cities, or drinks..."
          placeholderTextColor={Colors.inkSubtle}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {searchInput ? (
          <Pressable onPress={() => setSearchInput('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={Colors.inkSubtle} />
          </Pressable>
        ) : null}
      </View>

      {cityChips.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}>
          <Pressable
            onPress={() => setSelectedCity('')}
            style={[
              styles.chip,
              selectedCity === '' && styles.chipActive,
            ]}>
            <Text
              style={[
                styles.chipText,
                selectedCity === '' && styles.chipTextActive,
              ]}>
              All Roasters
            </Text>
          </Pressable>
          {cityChips.map((city) => {
            const active = selectedCity.toLowerCase() === city.toLowerCase();
            return (
              <Pressable
                key={city}
                onPress={() => setSelectedCity(active ? '' : city)}
                style={[styles.chip, active && styles.chipActive]}>
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}>
                  {city}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      <Pressable
        onPress={() => router.push(user ? '/shop-form' : '/(tabs)/my-shop')}
        style={({ pressed }) => [styles.promoBanner, pressed && styles.pressed]}>
        <View style={styles.promoIcon}>
          <Ionicons name="storefront-outline" size={20} color={Colors.primary} />
        </View>
        <View style={styles.promoBody}>
          <Text style={styles.promoTitle}>Brew & Sell on Cofecup</Text>
          <Text style={styles.promoSubtitle}>
            Launch your own coffee shop and add menu items in minutes.
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.primary} />
      </Pressable>

      <View style={styles.resultsBar}>
        <View style={styles.resultsMetaRow}>
          <Text style={styles.resultsCountText}>
            {loading || error
              ? 'Discover local roasters'
              : totalShops > displayedShops.length
                ? `Showing ${displayedShops.length} of ${totalShops} coffee shops${selectedCity ? ` in ${selectedCity}` : ''}`
                : `${displayedShops.length} ${displayedShops.length === 1 ? 'coffee shop' : 'coffee shops'}${selectedCity ? ` in ${selectedCity}` : ''}`}
          </Text>
          {hasAnyResettableFilter ? (
            <Pressable onPress={clearFilters} hitSlop={8}>
              <Text style={styles.resetFilterText}>Reset</Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sortRow}>
          {SHOP_SORT_OPTIONS.map((option) => {
            const active = sortBy === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => setSortBy(option.key)}
                style={[styles.sortPill, active && styles.sortPillActive]}>
                <Text
                  style={[
                    styles.sortPillText,
                    active && styles.sortPillTextActive,
                  ]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );

  const renderShopCard = ({ item }: { item: CoffeeShop }) => {
    const products = item.products ?? [];
    const productCount = item.products_count ?? products.length;
    const startingPriceCents = getShopStartingPriceCents(products);

    return (
      <Pressable
        onPress={() =>
          router.push({ pathname: '/shop/[id]', params: { id: String(item.id) } })
        }
        style={({ pressed }) => [styles.shopCard, pressed && styles.cardPressed]}>
        <View style={styles.coverWrap}>
          <CoffeeImage
            uri={item.image_url}
            label={item.name}
            style={styles.coverImage}
          />
          <View style={styles.coverOverlay}>
            <View style={styles.cityTag}>
              <Ionicons name="location-outline" size={12} color={Colors.ink} />
              <Text style={styles.cityTagText}>{item.city}</Text>
            </View>
            <View style={styles.menuCountTag}>
              <Text style={styles.menuCountText}>
                {productCount} {productCount === 1 ? 'item' : 'items'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.shopCardBody}>
          <View style={styles.shopTitleRow}>
            <Text style={styles.shopName} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.visitPill}>
              <Text style={styles.visitText}>Visit</Text>
              <Ionicons name="arrow-forward" size={12} color={Colors.primary} />
            </View>
          </View>

          <View style={styles.shopMetaRow}>
            <Text style={styles.shopAddress} numberOfLines={1}>
              {item.address}
            </Text>
            {startingPriceCents !== null ? (
              <View style={styles.startingPricePill}>
                <Text style={styles.startingPriceText}>
                  From {formatCents(startingPriceCents)}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.shopDesc} numberOfLines={2}>
            {item.description}
          </Text>

          {products.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.miniProductsRow}>
              {products.slice(0, 6).map((product) => (
                <Pressable
                  key={product.id}
                  onPress={() =>
                    router.push({
                      pathname: '/shop/[id]',
                      params: {
                        id: String(item.id),
                        highlight: String(product.id),
                      },
                    })
                  }
                  style={styles.miniProduct}>
                  <CoffeeImage
                    uri={product.image_url}
                    icon="water-outline"
                    style={styles.miniProductImage}
                  />
                  <Text style={styles.miniProductName} numberOfLines={1}>
                    {product.name}
                  </Text>
                  <Text style={styles.miniProductPrice}>
                    {formatPrice(product.price)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.noProductsBadge}>
              <Text style={styles.noProductsText}>
                Menu coming soon · Tap to view shop
              </Text>
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  const renderFooter = () => {
    if (loading || error || displayedShops.length === 0) {
      return null;
    }

    if (loadMoreError) {
      return (
        <View style={styles.footerErrorCard}>
          <Text style={styles.footerErrorText}>{loadMoreError}</Text>
          <Pressable
            onPress={handleLoadMore}
            style={({ pressed }) => [
              styles.footerRetryBtn,
              pressed && styles.pressed,
            ]}>
            <Text style={styles.footerRetryText}>Retry</Text>
          </Pressable>
        </View>
      );
    }

    if (hasMorePages(currentPage, lastPage)) {
      const remaining = Math.max(0, totalShops - displayedShops.length);
      return (
        <View style={styles.footerWrap}>
          <Pressable
            onPress={handleLoadMore}
            disabled={loadingMore}
            style={({ pressed }) => [
              styles.loadMoreBtn,
              loadingMore && styles.loadMoreBtnDisabled,
              pressed && !loadingMore && styles.pressed,
            ]}>
            {loadingMore ? (
              <ActivityIndicator size="small" color={Colors.primary} />
            ) : (
              <Ionicons
                name="chevron-down-circle-outline"
                size={18}
                color={Colors.primary}
              />
            )}
            <Text style={styles.loadMoreText}>
              {loadingMore ? 'Loading more shops...' : 'Load more shops'}
            </Text>
          </Pressable>
          {remaining > 0 ? (
            <Text style={styles.footerHintText}>
              {remaining} more {remaining === 1 ? 'roaster' : 'roasters'} available
            </Text>
          ) : null}
        </View>
      );
    }

    if (currentPage > 1) {
      return (
        <View style={styles.footerWrap}>
          <Text style={styles.footerHintText}>All coffee shops loaded</Text>
        </View>
      );
    }

    return null;
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FlatList
        data={loading || error ? [] : displayedShops}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderShopCard}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchFeed(true)}
            tintColor={Colors.primary}
          />
        }
        ListEmptyComponent={
          loading ? (
            <StateView
              loading
              title="Brewing the feed..."
              message="Fetching coffee shops and fresh menus."
            />
          ) : error ? (
            <StateView
              icon="cloud-offline-outline"
              title="Feed unavailable"
              message={error}
              actionLabel="Try again"
              onAction={() => fetchFeed()}
            />
          ) : hasActiveFilter ? (
            <StateView
              icon="search-outline"
              title="No matching coffee shops"
              message="Try a different drink, shop name, or city."
              actionLabel="Clear filters"
              onAction={clearFilters}
            />
          ) : (
            <StateView
              icon="cafe-outline"
              title="No coffee shops yet"
              message="Be the first to open a roastery and list your drinks."
              actionLabel="Open a Shop"
              onAction={() => router.push(user ? '/shop-form' : '/auth')}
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
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: 40,
    gap: Spacing.lg,
  },
  headerBlock: {
    paddingTop: Spacing.sm,
    gap: Spacing.md,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  wordmark: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.ink,
    letterSpacing: -0.6,
  },
  greeting: {
    fontSize: 13,
    fontFamily: Fonts?.serif,
    fontStyle: 'italic',
    color: Colors.inkMuted,
  },
  cartPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primaryDark,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  cartPillEmpty: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cartPillText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  cartPillTextEmpty: {
    color: Colors.ink,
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
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.ink,
    paddingVertical: 0,
  },
  chipsRow: {
    gap: Spacing.sm,
    paddingVertical: 2,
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
  promoBanner: {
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
  promoIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoBody: {
    flex: 1,
    gap: 2,
  },
  promoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.ink,
  },
  promoSubtitle: {
    fontSize: 12,
    color: Colors.inkMuted,
  },
  resultsBar: {
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  resultsMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  resultsCountText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  resetFilterText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  sortRow: {
    gap: Spacing.sm,
  },
  sortPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceSoft,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sortPillActive: {
    backgroundColor: Colors.primaryDark,
    borderColor: Colors.primaryDark,
  },
  sortPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  sortPillTextActive: {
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
  cardPressed: {
    opacity: 0.96,
    transform: [{ scale: 0.995 }],
  },
  coverWrap: {
    height: 156,
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverOverlay: {
    position: 'absolute',
    left: Spacing.md,
    right: Spacing.md,
    bottom: Spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cityTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  cityTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.ink,
  },
  menuCountTag: {
    backgroundColor: 'rgba(38,23,16,0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  menuCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.white,
  },
  shopCardBody: {
    padding: Spacing.md,
    gap: 6,
  },
  shopTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  shopName: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    color: Colors.ink,
  },
  visitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surfaceTint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  visitText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  shopMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  shopAddress: {
    flex: 1,
    fontSize: 12,
    color: Colors.inkSubtle,
  },
  startingPricePill: {
    backgroundColor: Colors.surfaceSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  startingPriceText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  shopDesc: {
    fontSize: 13,
    lineHeight: 18,
    color: Colors.inkMuted,
  },
  miniProductsRow: {
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  miniProduct: {
    width: 112,
    backgroundColor: Colors.bg,
    borderRadius: Radius.md,
    padding: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  miniProductImage: {
    width: '100%',
    height: 76,
    borderRadius: Radius.sm,
  },
  miniProductName: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.ink,
  },
  miniProductPrice: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  noProductsBadge: {
    marginTop: Spacing.xs,
    backgroundColor: Colors.bg,
    borderRadius: Radius.sm,
    paddingVertical: 8,
    paddingHorizontal: Spacing.sm,
  },
  noProductsText: {
    fontSize: 12,
    color: Colors.inkSubtle,
  },
  footerWrap: {
    alignItems: 'center',
    gap: Spacing.xs,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
  },
  loadMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 11,
  },
  loadMoreBtnDisabled: {
    opacity: 0.7,
  },
  loadMoreText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  footerHintText: {
    fontSize: 12,
    color: Colors.inkSubtle,
  },
  footerErrorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    backgroundColor: Colors.surfaceDanger,
    borderWidth: 1,
    borderColor: Colors.danger,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  footerErrorText: {
    flex: 1,
    fontSize: 12,
    color: Colors.danger,
    fontWeight: '600',
  },
  footerRetryBtn: {
    backgroundColor: Colors.danger,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  footerRetryText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.85,
  },
});
