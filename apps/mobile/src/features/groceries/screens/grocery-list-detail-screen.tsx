import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Share,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ShoppingCartIllustration } from '../components/shopping-cart-illustration';
import {
  useClearCheckedItems,
  useDeleteGroceryItem,
  useDeleteGroceryList,
  useGroceryList,
  useUpdateGroceryItem,
  useUpdateGroceryList,
} from '../hooks/useGroceries';
import { useGroceriesStore } from '../store/groceries.store';
import { GroceryItem } from '../types/groceries.types';
import { openActionSheet } from '../../../shared/services/action-sheet';
import { toast } from '../../../shared/services/toast';
import { colors, fonts } from '../../../shared/theme/tokens';

type SortMode = 'recipe' | 'alphabetical';

interface GroceryListDetailScreenProps {
  listId: string;
  onBack: () => void;
}

export const GroceryListDetailScreen: React.FC<GroceryListDetailScreenProps> = ({
  listId,
  onBack,
}) => {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('recipe');

  const openListModal = useGroceriesStore((s) => s.openListModal);
  const openAddItemsModal = useGroceriesStore((s) => s.openAddItemsModal);

  const { data: list, isLoading, error, refetch } = useGroceryList(listId);
  const updateListMutation = useUpdateGroceryList();
  const deleteListMutation = useDeleteGroceryList();
  const updateItemMutation = useUpdateGroceryItem(listId);
  const deleteItemMutation = useDeleteGroceryItem(listId);
  const clearCheckedMutation = useClearCheckedItems(listId);

  const allItems = useMemo(() => list?.items ?? [], [list?.items]);

  const uncheckedItems = useMemo(() => {
    const filtered = allItems.filter((item) => !item.isPurchased);
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  }, [allItems]);

  const checkedItems = useMemo(() => {
    const filtered = allItems.filter((item) => item.isPurchased);
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
  }, [allItems]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const handleShare = async () => {
    if (!list) return;
    if (allItems.length === 0) {
      toast.warning('List is empty', 'Add items before sharing your list.');
      return;
    }

    const lines = [...uncheckedItems, ...checkedItems].map((item) => {
      const mark = item.isPurchased ? '[x]' : '[ ]';
      const qty = item.quantity && item.quantity !== '1' ? ` (${item.quantity})` : '';
      return `${mark} ${item.name}${qty}`;
    });

    try {
      await Share.share({
        message: `${list.name}\n\n${lines.join('\n')}`,
      });
    } catch {
      // User dismissed or share unavailable
    }
  };

  const handleToggleItem = (item: GroceryItem) => {
    updateItemMutation.mutate(
      {
        itemId: item.id,
        dto: { isPurchased: !item.isPurchased },
      },
      {
        onError: (err) => {
          toast.error('Failed to update item', err.message);
        },
      }
    );
  };

  const handleItemLongPress = (item: GroceryItem) => {
    openActionSheet({
      title: item.name,
      sections: [
        {
          type: 'rows',
          rows: [
            {
              id: 'toggle',
              label: item.isPurchased ? 'Mark as needed' : 'Mark as checked',
              icon: item.isPurchased ? 'ellipse-outline' : 'checkmark-circle-outline',
              onPress: () => handleToggleItem(item),
            },
            {
              id: 'delete',
              label: 'Delete item',
              icon: 'trash-outline',
              destructive: true,
              onPress: () => {
                deleteItemMutation.mutate(item.id, {
                  onError: (err) => {
                    toast.error('Failed to remove item', err.message);
                  },
                });
              },
            },
          ],
        },
      ],
    });
  };

  const handleClearChecked = () => {
    if (checkedItems.length === 0) return;
    Alert.alert(
      'Clear checked items?',
      `Remove ${checkedItems.length} checked ${checkedItems.length === 1 ? 'item' : 'items'} from this list?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            clearCheckedMutation.mutate(
              checkedItems.map((i) => i.id),
              {
                onError: (err) => {
                  toast.error('Failed to clear items', err.message);
                },
              }
            );
          },
        },
      ]
    );
  };

  const handleHeaderMenu = () => {
    if (!list) return;
    openActionSheet({
      title: list.name,
      sections: [
        {
          type: 'rows',
          rows: [
            {
              id: 'rename',
              label: 'Rename list',
              icon: 'pencil-outline',
              onPress: () => {
                openListModal({
                  mode: 'edit',
                  initialName: list.name,
                  selectAllOnFocus: true,
                  onSubmit: (newName) => {
                    if (newName === list.name) return;
                    updateListMutation.mutate(
                      { id: list.id, dto: { name: newName } },
                      {
                        onSuccess: () => toast.success('List renamed'),
                        onError: (err) =>
                          toast.error('Failed to rename list', err.message),
                      }
                    );
                  },
                });
              },
            },
            {
              id: 'share',
              label: 'Share list',
              icon: 'share-social-outline',
              onPress: () => {
                void handleShare();
              },
            },
            {
              id: 'delete',
              label: 'Delete list',
              icon: 'trash-outline',
              destructive: true,
              onPress: () => {
                Alert.alert(
                  'Delete grocery list?',
                  `Remove "${list.name}" and all of its items?`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: () => {
                        deleteListMutation.mutate(list.id, {
                          onSuccess: () => {
                            toast.success('List deleted');
                            onBack();
                          },
                          onError: (err) =>
                            toast.error('Failed to delete list', err.message),
                        });
                      },
                    },
                  ]
                );
              },
            },
          ],
        },
      ],
    });
  };

  const hasAnyItems = allItems.length > 0;
  const itemCountLabel =
    uncheckedItems.length === 1 ? '1 item' : `${uncheckedItems.length} items`;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <StatusBar style="dark" />

      {/* Top Navigation Bar */}
      <View className="px-3 py-2 flex-row items-center justify-between border-b border-border/60 bg-surface">
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel="Go back"
          className="w-11 h-11 rounded-full items-center justify-center"
        >
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>

        <View className="flex-row items-center gap-1">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => {
              void handleShare();
            }}
            disabled={!list}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Share list"
            className="w-11 h-11 rounded-full items-center justify-center"
          >
            <Ionicons name="share-social-outline" size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleHeaderMenu}
            disabled={!list}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="List options"
            className="w-11 h-11 rounded-full items-center justify-center"
          >
            <Ionicons name="ellipsis-vertical" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Body */}
      {isLoading && !refreshing ? (
        <View className="flex-1 items-center justify-center pb-16">
          <ActivityIndicator size="large" color={colors.primaryDark} />
          <Text
            style={{ fontFamily: fonts.medium }}
            className="text-xs text-text-secondary mt-3"
          >
            Loading list...
          </Text>
        </View>
      ) : error ? (
        <View className="px-5 pt-4">
          <View className="py-12 items-center justify-center bg-surface rounded-2xl border border-border p-6">
            <Ionicons name="alert-circle-outline" size={32} color={colors.error} />
            <Text
              style={{ fontFamily: fonts.bold }}
              className="text-sm text-text-primary mt-2"
            >
              Failed to load list
            </Text>
            <Text
              style={{ fontFamily: fonts.regular }}
              className="text-xs text-text-secondary text-center mt-1 mb-4"
            >
              {error.message}
            </Text>
            <TouchableOpacity
              onPress={() => refetch()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="px-4 py-2 rounded-xl bg-primary-tint"
            >
              <Text
                style={{ fontFamily: fonts.semiBold }}
                className="text-xs text-primary-dark"
              >
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: 18,
            paddingBottom: 100,
            flexGrow: !hasAnyItems ? 1 : undefined,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primaryDark}
            />
          }
        >
          {/* List Title */}
          <Text
            style={{ fontFamily: fonts.bold }}
            className="text-[20px] text-text-primary tracking-tight"
            numberOfLines={2}
          >
            {list?.name ?? 'Grocery List'}
          </Text>

          {!hasAnyItems ? (
            <View className="flex-1 items-center justify-center px-6 pb-20">
              <ShoppingCartIllustration size={210} />
              <Text
                style={{ fontFamily: fonts.bold }}
                className="text-[20px] text-text-primary text-center mt-5 tracking-tight"
              >
                Add items to your list
              </Text>
            </View>
          ) : (
            <>
              {/* Item Count & Sort Toggle Row */}
              <View className="flex-row items-center justify-between mt-1.5 mb-5">
                <Text
                  style={{ fontFamily: fonts.medium }}
                  className="text-[13.5px] text-text-secondary"
                >
                  {itemCountLabel}
                </Text>

                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() =>
                    setSortMode((prev) =>
                      prev === 'recipe' ? 'alphabetical' : 'recipe'
                    )
                  }
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  className="flex-row items-center bg-surface border border-border rounded-xl px-3 h-9"
                >
                  <Ionicons name="swap-vertical" size={14} color={colors.textPrimary} />
                  <Text
                    style={{ fontFamily: fonts.semiBold }}
                    className="text-[13px] text-text-primary ml-1.5"
                  >
                    {sortMode === 'recipe' ? 'Recipe' : 'A–Z'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Unchecked Items Group */}
              {uncheckedItems.length > 0 && (
                <View className="mb-6">
                  <Text
                    style={{ fontFamily: fonts.semiBold }}
                    className="text-[14px] text-text-secondary mb-2.5 ml-1"
                  >
                    {sortMode === 'recipe' ? 'Other' : 'Items'}
                  </Text>

                  <View className="bg-surface rounded-2xl border border-border overflow-hidden">
                    {uncheckedItems.map((item, index) => {
                      const isLast = index === uncheckedItems.length - 1;
                      return (
                        <TouchableOpacity
                          key={item.id}
                          activeOpacity={0.65}
                          onPress={() => handleToggleItem(item)}
                          onLongPress={() => handleItemLongPress(item)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: false }}
                          className="flex-row items-center justify-between px-4 min-h-[56px]"
                          style={
                            !isLast
                              ? {
                                  borderBottomWidth: 1,
                                  borderBottomColor: 'rgba(230, 234, 228, 0.7)',
                                }
                              : undefined
                          }
                        >
                          <View className="flex-1 flex-row items-center pr-3">
                            <Text
                              style={{ fontFamily: fonts.medium }}
                              className="text-[15.5px] text-text-primary"
                            >
                              {item.name}
                            </Text>
                            {Boolean(item.quantity && item.quantity !== '1') && (
                              <Text
                                style={{ fontFamily: fonts.regular }}
                                className="text-[13px] text-text-secondary ml-2"
                              >
                                {item.quantity}
                              </Text>
                            )}
                          </View>

                          <View className="w-[22px] h-[22px] rounded-[6px] border border-border bg-surface items-center justify-center" />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* Checked Items Group */}
              {checkedItems.length > 0 && (
                <View>
                  <View className="flex-row items-center justify-between mb-2.5 pl-1">
                    <Text
                      style={{ fontFamily: fonts.semiBold }}
                      className="text-[14px] text-text-secondary"
                    >
                      Checked Items
                    </Text>

                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={handleClearChecked}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      className="bg-surface border border-border rounded-xl px-3.5 h-8 items-center justify-center"
                    >
                      <Text
                        style={{ fontFamily: fonts.semiBold }}
                        className="text-[13px] text-text-primary"
                      >
                        Clear
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View className="bg-surface rounded-2xl border border-border overflow-hidden">
                    {checkedItems.map((item, index) => {
                      const isLast = index === checkedItems.length - 1;
                      return (
                        <TouchableOpacity
                          key={item.id}
                          activeOpacity={0.65}
                          onPress={() => handleToggleItem(item)}
                          onLongPress={() => handleItemLongPress(item)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: true }}
                          className="flex-row items-center justify-between px-4 min-h-[56px]"
                          style={
                            !isLast
                              ? {
                                  borderBottomWidth: 1,
                                  borderBottomColor: 'rgba(230, 234, 228, 0.7)',
                                }
                              : undefined
                          }
                        >
                          <View className="flex-1 flex-row items-center pr-3">
                            <Text
                              style={{ fontFamily: fonts.medium }}
                              className="text-[15.5px] text-text-secondary"
                            >
                              {item.name}
                            </Text>
                            {Boolean(item.quantity && item.quantity !== '1') && (
                              <Text
                                style={{ fontFamily: fonts.regular }}
                                className="text-[13px] text-text-secondary/80 ml-2"
                              >
                                {item.quantity}
                              </Text>
                            )}
                          </View>

                          <View className="w-[22px] h-[22px] rounded-[6px] bg-primary-dark items-center justify-center">
                            <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* Floating Action Button (+) matching RecipesScreen, MealsScreen & GroceryListScreen */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => openAddItemsModal(listId)}
        disabled={!list}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel="Add items to list"
        className={`absolute right-5 bottom-4 w-14 h-14 rounded-[12px] bg-primary items-center justify-center ${
          !list ? 'opacity-50' : ''
        }`}
      >
        <Ionicons name="add" size={28} color={colors.onPrimary || '#0F2A0F'} />
      </TouchableOpacity>
    </View>
  );
};
