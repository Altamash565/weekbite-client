import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  Share,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect } from 'react-native-svg';
import { WishlistIllustration } from '../components/wishlist-illustration';
import { RecipeCard } from '../components/recipe-card';
import { useFavorites, useMyRecipes, useToggleFavorite } from '../hooks/useRecipes';
import {
  ALL_FAVOURITES_COLLECTION_ID,
  useCollectionsStore,
} from '../store/collections.store';
import { Recipe } from '../types/recipes.types';
import { openActionSheet } from '../../../shared/services/action-sheet';
import { toast } from '../../../shared/services/toast';
import { colors, fonts } from '../../../shared/theme/tokens';

const ViewToggleIcon: React.FC<{ viewMode: 'grid' | 'list' }> = ({ viewMode }) => {
  if (viewMode === 'list') {
    return (
      <Svg
        width={17}
        height={17}
        viewBox="0 0 24 24"
        fill="none"
        stroke={colors.textPrimary}
        strokeWidth={1.75}
      >
        <Rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
        <Rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
        <Rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
        <Rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
      </Svg>
    );
  }

  return (
    <Svg
      width={17}
      height={17}
      viewBox="0 0 24 24"
      fill="none"
      stroke={colors.textPrimary}
      strokeWidth={1.75}
    >
      <Rect x="4" y="5" width="16" height="5.5" rx="2.5" />
      <Rect x="4" y="13.5" width="16" height="5.5" rx="2.5" />
    </Svg>
  );
};

interface CollectionDetailScreenProps {
  collectionId: string;
  onBack: () => void;
  onSelectRecipe: (recipeId: string) => void;
}

export const CollectionDetailScreen: React.FC<CollectionDetailScreenProps> = ({
  collectionId,
  onBack,
  onSelectRecipe,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.floor((windowWidth - 40 - 14) / 2);

  const [refreshing, setRefreshing] = useState(false);
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');

  const isAllFavourites = collectionId === ALL_FAVOURITES_COLLECTION_ID;

  const collections = useCollectionsStore((s) => s.collections);
  const renameCollection = useCollectionsStore((s) => s.renameCollection);
  const deleteCollection = useCollectionsStore((s) => s.deleteCollection);
  const removeRecipeFromCollection = useCollectionsStore((s) => s.removeRecipeFromCollection);
  const openCollectionModal = useCollectionsStore((s) => s.openCollectionModal);
  const openPickerModal = useCollectionsStore((s) => s.openPickerModal);

  const { data: favorites = [], refetch: refetchFavorites } = useFavorites();
  const { data: myRecipes = [], refetch: refetchRecipes } = useMyRecipes();
  const toggleFavoriteMutation = useToggleFavorite();

  const activeCollection = useMemo(
    () => collections.find((c) => c.id === collectionId) ?? null,
    [collections, collectionId]
  );

  const title = isAllFavourites ? 'Favourites' : (activeCollection?.name ?? 'Collection');

  const recipeById = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of myRecipes) {
      map.set(r.id, r);
    }
    for (const f of favorites) {
      if (f.recipe && !map.has(f.recipeId)) {
        map.set(f.recipeId, f.recipe);
      }
    }
    return map;
  }, [myRecipes, favorites]);

  const recipes = useMemo(() => {
    if (isAllFavourites) {
      return favorites
        .map((fav) => fav.recipe ?? recipeById.get(fav.recipeId))
        .filter((r): r is Recipe => Boolean(r));
    }
    if (!activeCollection) return [];
    return activeCollection.recipeIds
      .map((rid) => recipeById.get(rid))
      .filter((r): r is Recipe => Boolean(r));
  }, [isAllFavourites, favorites, activeCollection, recipeById]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchFavorites(), refetchRecipes()]);
    setRefreshing(false);
  };

  const handleShare = async () => {
    if (recipes.length === 0) {
      toast.warning('Collection is empty', 'Add recipes before sharing.');
      return;
    }

    const lines = recipes.map((r) => `• ${r.title}`);
    try {
      await Share.share({
        message: `${title}\n\n${lines.join('\n')}`,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const handleRemoveRecipe = (recipe: Recipe) => {
    if (isAllFavourites) {
      toggleFavoriteMutation.mutate({ recipeId: recipe.id, isFavorited: true });
      return;
    }
    removeRecipeFromCollection(collectionId, recipe.id);
    toast.success('Removed from collection');
  };

  const handleRecipeLongPress = (recipe: Recipe) => {
    openActionSheet({
      title: recipe.title,
      sections: [
        {
          type: 'rows',
          rows: [
            {
              id: 'open',
              label: 'Open recipe',
              icon: 'book-outline',
              onPress: () => onSelectRecipe(recipe.id),
            },
            {
              id: 'remove',
              label: isAllFavourites
                ? 'Remove from Favourites'
                : 'Remove from collection',
              icon: 'trash-outline',
              destructive: true,
              onPress: () => handleRemoveRecipe(recipe),
            },
          ],
        },
      ],
    });
  };

  const handleHeaderMenu = () => {
    const rows = isAllFavourites
      ? [
          {
            id: 'share',
            label: 'Share collection',
            icon: 'share-social-outline' as const,
            onPress: () => {
              void handleShare();
            },
          },
        ]
      : [
          {
            id: 'rename',
            label: 'Rename collection',
            icon: 'pencil-outline' as const,
            onPress: () => {
              openCollectionModal({
                mode: 'edit',
                initialName: title,
                onSubmit: (newName) => {
                  if (newName === title) return;
                  renameCollection(collectionId, newName);
                  toast.success('Collection renamed');
                },
              });
            },
          },
          {
            id: 'share',
            label: 'Share collection',
            icon: 'share-social-outline' as const,
            onPress: () => {
              void handleShare();
            },
          },
          {
            id: 'delete',
            label: 'Delete collection',
            icon: 'trash-outline' as const,
            destructive: true,
            onPress: () => {
              Alert.alert(
                'Delete collection?',
                `Remove "${title}"? Your recipes will stay safe in your Cookbook.`,
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: () => {
                      deleteCollection(collectionId);
                      toast.success('Collection deleted');
                      onBack();
                    },
                  },
                ]
              );
            },
          },
        ];

    openActionSheet({
      title,
      sections: [{ type: 'rows', rows }],
    });
  };

  const countLabel = recipes.length === 1 ? '1 recipe' : `${recipes.length} recipes`;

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
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Share collection"
            className="w-11 h-11 rounded-full items-center justify-center"
          >
            <Ionicons name="share-social-outline" size={22} color={colors.textPrimary} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleHeaderMenu}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Collection options"
            className="w-11 h-11 rounded-full items-center justify-center"
          >
            <Ionicons name="ellipsis-vertical" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      <FlatList
        key={layoutMode}
        data={recipes}
        keyExtractor={(item: Recipe) => item.id}
        numColumns={layoutMode === 'grid' ? 2 : 1}
        columnWrapperStyle={layoutMode === 'grid' ? { gap: 14 } : undefined}
        ListHeaderComponent={
          <View className={recipes.length > 0 ? 'pb-3.5' : 'pb-2'}>
            <Text
              style={{ fontFamily: fonts.bold }}
              className="text-[20px] text-text-primary tracking-tight"
              numberOfLines={2}
            >
              {title}
            </Text>

            {recipes.length > 0 && (
              <View className="flex-row items-center justify-between mt-2">
                <Text
                  style={{ fontFamily: fonts.medium }}
                  className="text-[13px] text-text-secondary"
                >
                  {countLabel}
                </Text>

                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() =>
                    setLayoutMode((prev) => (prev === 'grid' ? 'list' : 'grid'))
                  }
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel={
                    layoutMode === 'grid'
                      ? 'Switch to list layout'
                      : 'Switch to grid layout'
                  }
                  className="w-9 h-9 rounded-xl border border-border bg-surface items-center justify-center"
                >
                  <ViewToggleIcon viewMode={layoutMode} />
                </TouchableOpacity>
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <RecipeCard
            recipe={item}
            layout={layoutMode}
            cardWidth={layoutMode === 'grid' ? cardWidth : undefined}
            onPress={() => onSelectRecipe(item.id)}
            onLongPress={() => handleRecipeLongPress(item)}
          />
        )}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 18,
          paddingBottom: 96,
          flexGrow: recipes.length === 0 ? 1 : undefined,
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
            <WishlistIllustration size={210} />
            <Text
              style={{ fontFamily: fonts.bold }}
              className="text-[20px] text-text-primary text-center mt-5 tracking-tight"
            >
              Add recipes to your favourites
            </Text>
          </View>
        }
      />

      {/* Floating Action Button (+) matching RecipesScreen, MealsScreen & GroceryListScreen */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => openPickerModal(collectionId, title)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel="Add recipes to collection"
        className="absolute right-5 bottom-4 w-14 h-14 rounded-[12px] bg-primary items-center justify-center"
      >
        <Ionicons name="add" size={28} color={colors.onPrimary || '#0F2A0F'} />
      </TouchableOpacity>
    </View>
  );
};
