import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ShoppingCartIllustration } from '../components/shopping-cart-illustration';
import { GroceryListCard } from '../components/grocery-list-card';
import {
  useCreateGroceryList,
  useDeleteGroceryList,
  useGroceryLists,
  useUpdateGroceryList,
} from '../hooks/useGroceries';
import {
  formatDefaultGroceryListName,
  useGroceriesStore,
} from '../store/groceries.store';
import { GroceryList } from '../types/groceries.types';
import { openActionSheet } from '../../../shared/services/action-sheet';
import { toast } from '../../../shared/services/toast';
import { colors, fonts } from '../../../shared/theme/tokens';

interface GroceryListScreenProps {
  onOpenList?: (listId: string) => void;
}

export const GroceryListScreen: React.FC<GroceryListScreenProps> = ({ onOpenList }) => {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  const openListModal = useGroceriesStore((s) => s.openListModal);

  const { data: lists = [], isLoading, error, refetch } = useGroceryLists();
  const createMutation = useCreateGroceryList();
  const updateMutation = useUpdateGroceryList();
  const deleteMutation = useDeleteGroceryList();

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const handleOpenCreateModal = () => {
    openListModal({
      mode: 'create',
      initialName: formatDefaultGroceryListName(),
      selectAllOnFocus: true,
      onSubmit: (name) => {
        createMutation.mutate(
          { name },
          {
            onSuccess: (created) => {
              toast.success('List created', created.name);
            },
            onError: (err) => {
              toast.error('Failed to create list', err.message);
            },
          }
        );
      },
    });
  };

  const handleListOptions = (list: GroceryList) => {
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
                    updateMutation.mutate(
                      { id: list.id, dto: { name: newName } },
                      {
                        onSuccess: () => {
                          toast.success('List renamed');
                        },
                        onError: (err) => {
                          toast.error('Failed to rename list', err.message);
                        },
                      }
                    );
                  },
                });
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
                        deleteMutation.mutate(list.id, {
                          onSuccess: () => {
                            toast.success('List deleted');
                          },
                          onError: (err) => {
                            toast.error('Failed to delete list', err.message);
                          },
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

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <StatusBar style="dark" />

      {/* Header matching MealsScreen & RecipesScreen */}
      <View className="px-5 pt-3 pb-2.5 border-b border-border/60 bg-surface">
        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-2xl text-text-primary tracking-tight"
        >
          Lists
        </Text>
      </View>

      {/* Main Content */}
      {isLoading && !refreshing ? (
        <View className="flex-1 items-center justify-center pb-16">
          <ActivityIndicator size="large" color={colors.primaryDark} />
          <Text
            style={{ fontFamily: fonts.medium }}
            className="text-xs text-text-secondary mt-3"
          >
            Loading your grocery lists...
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
              Failed to load grocery lists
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
        <FlatList
          data={lists}
          keyExtractor={(item: GroceryList) => item.id}
          renderItem={({ item }) => (
            <GroceryListCard
              list={item}
              onPress={() => {
                if (item.id.startsWith('temp-list-')) return;
                onOpenList?.(item.id);
              }}
              onMorePress={() => {
                if (item.id.startsWith('temp-list-')) return;
                handleListOptions(item);
              }}
            />
          )}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 16,
            paddingBottom: 92,
            flexGrow: lists.length === 0 ? 1 : undefined,
          }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primaryDark}
            />
          }
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-6 pb-20">
              <ShoppingCartIllustration size={210} />
              <Text
                style={{ fontFamily: fonts.bold }}
                className="text-[18px] text-text-primary text-center mt-4"
              >
                No grocery lists yet
              </Text>
              <Text
                style={{ fontFamily: fonts.regular }}
                className="text-sm text-text-secondary text-center mt-1.5 leading-5"
              >
                Tap the + button to create your first shopping list for the week.
              </Text>
            </View>
          }
        />
      )}

      {/* Floating Action Button (+) matching RecipesScreen */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={handleOpenCreateModal}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel="Create grocery list"
        className="absolute right-5 bottom-4 w-14 h-14 rounded-[12px] bg-primary items-center justify-center"
      >
        <Ionicons name="add" size={28} color={colors.onPrimary || '#0F2A0F'} />
      </TouchableOpacity>
    </View>
  );
};
