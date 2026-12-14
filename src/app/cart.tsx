import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CoffeeImage } from '@/components/CoffeeImage';
import { StateView } from '@/components/StateView';
import { Colors, Radius, Shadow, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { ApiError, orderApi } from '@/lib/api';
import {
  BARISTA_NOTE_PRESETS,
  composeOrderNotes,
  estimatePrepMinutes,
  getLineItemSubtotalCents,
  hasNotePreset,
  MAX_ORDER_NOTES_LENGTH,
  PICKUP_WINDOW_OPTIONS,
  toggleNotePreset,
} from '@/lib/checkout';
import { confirmAction } from '@/lib/confirm';
import { formatCents } from '@/lib/core';
import type { CartItem } from '@/lib/types';

export default function CartScreen() {
  const { token, user } = useAuth();
  const {
    cart,
    itemCount,
    subtotalCents,
    notes,
    pickupWindow,
    setNotes,
    setPickupWindow,
    setQuantity,
    removeItem,
    restoreItem,
    clearCart,
  } = useCart();

  const [lastRemoved, setLastRemoved] = useState<{
    shopId: number;
    shopName: string;
    item: CartItem;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const prepEstimate = estimatePrepMinutes(itemCount);
  const selectedPickupLabel =
    PICKUP_WINDOW_OPTIONS.find((opt) => opt.key === pickupWindow)?.label ??
    'ASAP';

  const handleRemoveItem = (item: CartItem) => {
    if (cart.shopId !== null) {
      setLastRemoved({
        shopId: cart.shopId,
        shopName: cart.shopName,
        item,
      });
    }
    removeItem(item.productId);
  };

  const handleUndoRemove = () => {
    if (!lastRemoved) {
      return;
    }
    restoreItem(lastRemoved.shopId, lastRemoved.shopName, lastRemoved.item);
    setLastRemoved(null);
  };

  const handleClearCart = async () => {
    const confirmed = await confirmAction(
      'Clear your cart?',
      `Remove all ${itemCount} ${itemCount === 1 ? 'item' : 'items'} from ${cart.shopName}?`,
      'Clear Cart',
      true
    );
    if (!confirmed) {
      return;
    }
    setLastRemoved(null);
    clearCart();
  };

  const handleCheckout = async () => {
    if (!token || !user) {
      router.push('/auth');
      return;
    }

    if (!cart.shopId || cart.items.length === 0) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const order = await orderApi.place(token, {
        coffee_shop_id: cart.shopId,
        notes: composeOrderNotes(pickupWindow, notes),
        items: cart.items.map((item) => ({
          product_id: item.productId,
          quantity: item.quantity,
        })),
      });

      setLastRemoved(null);
      clearCart();
      router.replace({
        pathname: '/orders/[id]',
        params: { id: String(order.id) },
      });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not place your order. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const undoBanner = lastRemoved ? (
    <View style={styles.undoBanner}>
      <View style={styles.undoLeft}>
        <Ionicons name="refresh-circle-outline" size={18} color={Colors.primary} />
        <Text style={styles.undoText} numberOfLines={1}>
          Removed {lastRemoved.item.name}
        </Text>
      </View>
      <View style={styles.undoActions}>
        <Pressable onPress={handleUndoRemove} style={styles.undoBtn}>
          <Text style={styles.undoBtnText}>Undo</Text>
        </Pressable>
        <Pressable onPress={() => setLastRemoved(null)} hitSlop={8}>
          <Ionicons name="close" size={16} color={Colors.inkSubtle} />
        </Pressable>
      </View>
    </View>
  ) : null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={20} color={Colors.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>Your Cart</Text>
        {cart.items.length > 0 ? (
          <Pressable onPress={handleClearCart}>
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        ) : (
          <View style={styles.headerSpacer} />
        )}
      </View>

      {cart.items.length === 0 ? (
        <View style={styles.emptyWrap}>
          {lastRemoved ? (
            <View style={styles.emptyUndoWrap}>{undoBanner}</View>
          ) : null}
          <StateView
            icon="bag-handle-outline"
            title="Your cup is empty"
            message="Explore local coffee shops and add your favorite drinks to order."
            actionLabel="Browse Coffee Shops"
            onAction={() => router.replace('/')}
          />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            {undoBanner}

            <View style={styles.shopBanner}>
              <View style={styles.shopBannerLeft}>
                <Ionicons
                  name="storefront-outline"
                  size={18}
                  color={Colors.primary}
                />
                <View>
                  <Text style={styles.orderingFrom}>Ordering from</Text>
                  <Text style={styles.shopName}>{cart.shopName}</Text>
                </View>
              </View>
              <Pressable
                onPress={() => {
                  if (cart.shopId) {
                    router.push({
                      pathname: '/shop/[id]',
                      params: { id: String(cart.shopId) },
                    });
                  }
                }}>
                <Text style={styles.addMoreText}>+ Add more</Text>
              </Pressable>
            </View>

            <View style={styles.card}>
              {cart.items.map((item, index) => (
                <View
                  key={item.productId}
                  style={[
                    styles.itemRow,
                    index < cart.items.length - 1 && styles.itemDivider,
                  ]}>
                  <CoffeeImage
                    uri={item.imageUrl}
                    icon="water-outline"
                    style={styles.itemImage}
                  />
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemUnitPrice}>
                      {formatCents(item.priceCents)} each
                    </Text>
                    <Text style={styles.itemPrice}>
                      {formatCents(getLineItemSubtotalCents(item))}
                    </Text>
                  </View>
                  <View style={styles.itemControls}>
                    <Pressable
                      onPress={() => handleRemoveItem(item)}
                      hitSlop={6}>
                      <Ionicons
                        name="trash-outline"
                        size={17}
                        color={Colors.inkSubtle}
                      />
                    </Pressable>
                    <View style={styles.stepper}>
                      <Pressable
                        onPress={() =>
                          item.quantity <= 1
                            ? handleRemoveItem(item)
                            : setQuantity(item.productId, item.quantity - 1)
                        }
                        style={styles.stepBtn}>
                        <Ionicons name="remove" size={14} color={Colors.ink} />
                      </Pressable>
                      <Text style={styles.stepQty}>{item.quantity}</Text>
                      <Pressable
                        onPress={() =>
                          setQuantity(item.productId, item.quantity + 1)
                        }
                        style={styles.stepBtn}>
                        <Ionicons name="add" size={14} color={Colors.primary} />
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionLabel}>Pickup Time</Text>
                <View style={styles.prepBadge}>
                  <Ionicons name="time-outline" size={13} color={Colors.sage} />
                  <Text style={styles.prepBadgeText}>
                    Est. {prepEstimate.label}
                  </Text>
                </View>
              </View>
              <View style={styles.chipWrap}>
                {PICKUP_WINDOW_OPTIONS.map((option) => {
                  const active = pickupWindow === option.key;
                  return (
                    <Pressable
                      key={option.key}
                      onPress={() => setPickupWindow(option.key)}
                      style={[
                        styles.optionChip,
                        active && styles.optionChipActive,
                      ]}>
                      <Text
                        style={[
                          styles.optionChipText,
                          active && styles.optionChipTextActive,
                        ]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionLabel}>Barista Notes (optional)</Text>
                <Text style={styles.charCounter}>
                  {notes.length}/{MAX_ORDER_NOTES_LENGTH}
                </Text>
              </View>
              <View style={styles.chipWrap}>
                {BARISTA_NOTE_PRESETS.map((preset) => {
                  const active = hasNotePreset(notes, preset);
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => setNotes(toggleNotePreset(notes, preset))}
                      style={[
                        styles.presetChip,
                        active && styles.presetChipActive,
                      ]}>
                      <Text
                        style={[
                          styles.presetChipText,
                          active && styles.presetChipTextActive,
                        ]}>
                        {active ? `✓ ${preset}` : `+ ${preset}`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Less ice, oat milk, extra hot..."
                placeholderTextColor={Colors.inkSubtle}
                multiline
                maxLength={MAX_ORDER_NOTES_LENGTH}
                style={styles.notesInput}
              />
            </View>

            <View style={styles.card}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  Items ({itemCount})
                </Text>
                <Text style={styles.summaryVal}>
                  {formatCents(subtotalCents)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Pickup</Text>
                <Text style={styles.summaryVal}>{selectedPickupLabel}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Est. Prep Time</Text>
                <Text style={styles.summaryVal}>~{prepEstimate.label}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Pickup Fee</Text>
                <Text style={styles.freeVal}>FREE</Text>
              </View>
              <View style={[styles.summaryRow, styles.totalRow]}>
                <Text style={styles.totalLabel}>Total</Text>
                <Text style={styles.totalVal}>
                  {formatCents(subtotalCents)}
                </Text>
              </View>
            </View>

            {error ? (
              <View style={styles.errorBanner}>
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={Colors.danger}
                />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              disabled={submitting}
              onPress={handleCheckout}
              style={({ pressed }) => [
                styles.checkoutBtn,
                submitting && styles.disabledBtn,
                pressed && styles.pressed,
              ]}>
              {submitting ? (
                <ActivityIndicator color={Colors.white} />
              ) : (
                <>
                  <Text style={styles.checkoutText}>
                    {user
                      ? `Place Order · ${formatCents(subtotalCents)}`
                      : `Sign In to Place Order · ${formatCents(subtotalCents)}`}
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={18}
                    color={Colors.white}
                  />
                </>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  flex: {
    flex: 1,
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
  clearText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.danger,
  },
  headerSpacer: {
    width: 38,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  emptyUndoWrap: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  undoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceTint,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  undoLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  undoText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.ink,
  },
  undoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  undoBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  undoBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  shopBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surfaceTint,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
  },
  shopBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  orderingFrom: {
    fontSize: 11,
    color: Colors.inkMuted,
  },
  shopName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.ink,
  },
  addMoreText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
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
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  itemDivider: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  itemImage: {
    width: 56,
    height: 56,
    borderRadius: Radius.sm,
  },
  itemInfo: {
    flex: 1,
    gap: 3,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.ink,
  },
  itemUnitPrice: {
    fontSize: 12,
    color: Colors.inkSubtle,
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  itemControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceSoft,
    borderRadius: Radius.pill,
    padding: 3,
    gap: 8,
  },
  stepBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepQty: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.ink,
    minWidth: 14,
    textAlign: 'center',
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.ink,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  prepBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.surfaceSage,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  prepBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.sage,
  },
  charCounter: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.inkSubtle,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  optionChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: Colors.bg,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  optionChipActive: {
    backgroundColor: Colors.primaryDark,
    borderColor: Colors.primaryDark,
  },
  optionChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.inkMuted,
  },
  optionChipTextActive: {
    color: Colors.white,
  },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceSoft,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  presetChipActive: {
    backgroundColor: Colors.surfaceTint,
    borderColor: Colors.primary,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.inkMuted,
  },
  presetChipTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  notesInput: {
    backgroundColor: Colors.bg,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.sm,
    minHeight: 72,
    fontSize: 14,
    color: Colors.ink,
    textAlignVertical: 'top',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    color: Colors.inkMuted,
  },
  summaryVal: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.ink,
  },
  freeVal: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.sage,
  },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
    marginTop: Spacing.xs,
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
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surfaceDanger,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: Colors.danger,
  },
  footer: {
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    borderRadius: Radius.pill,
    paddingVertical: 15,
  },
  disabledBtn: {
    opacity: 0.7,
  },
  checkoutText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  pressed: {
    opacity: 0.88,
  },
});
