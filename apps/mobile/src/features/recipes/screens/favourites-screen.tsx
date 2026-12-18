import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CollectionCollageCard } from '../components/collection-collage-card';
import { useFavorites, useMyRecipes } from '../hooks/useRecipes';
import {
  ALL_FAVOURITES_COLLECTION_ID,
  useCollectionsStore,
} from '../store/collections.store';
import { Recipe } from '../types/recipes.types';
import { toast } from '../../../shared/services/toast';
import { colors, fonts } from '../../../shared/theme/tokens';

interface FavouritesScreenProps {
  onOpenCollection?: (collectionId: string) => void;
}

export const FavouritesScreen: React.FC<FavouritesScreenProps> = ({
  onOpenCollection,
}) => {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);

  const sortOrder = useCollectionsStore((s) => s.sortOrder);
  const toggleSortOrder = useCollectionsStore((s) => s.toggleSortOrder);
  const collections = useCollectionsStore((s) => s.collections);
  const createCollection = useCollectionsStore((s) => s.createCollection);
  const openCollectionModal = useCollectionsStore((s) => s.openCollectionModal);

  const {
    data: favorites = [],
    isLoading,
    refetch: refetchFavorites,
    error,
  } = useFavorites();
  const { data: myRecipes = [], refetch: refetchRecipes } = useMyRecipes();

  const recipeById = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of myRecipes) {
      map.set(r.id, r);
    }
    for (const fav of favorites) {
      if (fav.recipe && !map.has(fav.recipeId)) {
        map.set(fav.recipeId, fav.recipe);
      }
    }
    return map;
  }, [myRecipes, favorites]);

  const collectionCards = useMemo(() => {
    const customCards = collections.map((col) => {
      const images: Array<string | null | undefined> = [];
      for (const rid of col.recipeIds) {
        const img = recipeById.get(rid)?.image;
        if (img && images.length < 3 && !images.includes(img)) {
          images.push(img);
        }
      }
      return {
        id: col.id,
        title: col.name,
        recipeCount: col.recipeIds.length,
        images,
        createdAt: col.createdAt,
      };
    });

    customCards.sort((a, b) =>
      sortOrder === 'newest' ? b.createdAt - a.createdAt : a.createdAt - b.createdAt
    );

    const favImages: Array<string | null | undefined> = [];
    for (const fav of favorites) {
      const img = fav.recipe?.image ?? recipeById.get(fav.recipeId)?.image;
      if (img && favImages.length < 3 && !favImages.includes(img)) {
        favImages.push(img);
      }
    }

    const allFavouritesCard = {
      id: ALL_FAVOURITES_COLLECTION_ID,
      title: 'Favourites',
      recipeCount: favorites.length,
      images: favImages,
      createdAt: 0,
    };

    return [allFavouritesCard, ...customCards];
  }, [collections, favorites, recipeById, sortOrder]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchFavorites(), refetchRecipes()]);
    setRefreshing(false);
  };

  const handleOpenCreateModal = () => {
    openCollectionModal({
      mode: 'create',
      initialName: '',
      onSubmit: (name) => {
        const created = createCollection(name);
        toast.success('Collection created', created.name);
      },
    });
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <StatusBar style="dark" />

      {/* Top Header matching MealsScreen */}
      <View className="px-5 pt-3 pb-2.5 border-b border-border/60 bg-surface">
        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-2xl text-text-primary tracking-tight"
        >
          Favourites
        </Text>
      </View>

      {/* Sort Filter Row matching MealsScreen */}
      <View className="px-5 pt-3 pb-2 flex-row items-center justify-end">
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={toggleSortOrder}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          className="flex-row items-center bg-surface border border-border rounded-xl px-3.5 h-[40px]"
        >
          <Ionicons name="swap-vertical" size={15} color={colors.textPrimary} />
          <Text
            style={{ fontFamily: fonts.semiBold }}
            className="text-[13px] text-text-primary ml-1.5"
          >
            {sortOrder === 'newest' ? 'Newest' : 'Oldest'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Collections Collage Feed */}
      {isLoading && !refreshing ? (
        <View className="flex-1 items-center justify-center pb-16">
          <ActivityIndicator size="large" color={colors.primaryDark} />
          <Text
            style={{ fontFamily: fonts.medium }}
            className="text-xs text-text-secondary mt-3"
          >
            Loading your collections...
          </Text>
        </View>
      ) : (
        <ScrollView
          className="flex-1 px-5 pt-2"
          contentContainerStyle={{ paddingBottom: 92 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primaryDark}
            />
          }
        >
          {error ? (
            <View className="py-12 items-center justify-center bg-surface rounded-2xl border border-border p-6 mt-2">
              <Ionicons name="alert-circle-outline" size={32} color={colors.error} />
              <Text
                style={{ fontFamily: fonts.bold }}
                className="text-sm text-text-primary mt-2"
              >
                Failed to load favourites
              </Text>
              <Text
                style={{ fontFamily: fonts.regular }}
                className="text-xs text-text-secondary text-center mt-1 mb-4"
              >
                {error.message}
              </Text>
              <TouchableOpacity
                onPress={() => refetchFavorites()}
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
          ) : (
            collectionCards.map((card) => (
              <CollectionCollageCard
                key={card.id}
                title={card.title}
                recipeCount={card.recipeCount}
                images={card.images}
                onPress={() => onOpenCollection?.(card.id)}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* Floating Action Button (+) matching RecipesScreen, MealsScreen & GroceryListScreen */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={handleOpenCreateModal}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel="Create collection"
        className="absolute right-5 bottom-4 w-14 h-14 rounded-[12px] bg-primary items-center justify-center"
      >
        <Ionicons name="add" size={28} color={colors.onPrimary || '#0F2A0F'} />
      </TouchableOpacity>
    </View>
  );
};
