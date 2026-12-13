import React, { useDeferredValue, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  RefreshControl,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect } from 'react-native-svg';
import { RecipeCard } from '../components/recipe-card';
import { RecipeDetailScreen } from './recipe-detail-screen';
import { CreateRecipeModal } from '../components/create-recipe-modal';
import { ChefIllustration } from '../components/chef-illustration';
import { useMyRecipes } from '../hooks/useRecipes';
import { Recipe } from '../types/recipes.types';
import { colors, fonts } from '../../../shared/theme/tokens';
import { useKeyboardVisible } from '../../../shared/hooks/useKeyboardVisible';

interface RecipesScreenProps {
  onNavigateToCreate?: () => void;
  onSelectRecipe?: (recipeId: string) => void;
}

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

export const RecipesScreen: React.FC<RecipesScreenProps> = ({
  onNavigateToCreate,
  onSelectRecipe,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.floor((windowWidth - 40 - 14) / 2);
  const isKeyboardVisible = useKeyboardVisible();
  const searchInputRef = React.useRef<React.ComponentRef<typeof TextInput>>(null);

  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid');
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const handleSelectRecipe = (id: string) => {
    if (onSelectRecipe) {
      onSelectRecipe(id);
    } else {
      setSelectedRecipeId(id);
    }
  };

  const {
    data: myRecipes = [],
    isLoading,
    refetch,
    error,
  } = useMyRecipes();

  const recipes = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();
    const filtered = !query
      ? [...myRecipes]
      : myRecipes.filter((recipe) => {
          if (recipe.title.toLowerCase().includes(query)) return true;
          if (recipe.description?.toLowerCase().includes(query)) return true;
          if (recipe.category.toLowerCase().includes(query)) return true;
          return Boolean(
            recipe.ingredients?.some((ing) => ing.name.toLowerCase().includes(query))
          );
        });

    filtered.sort((a, b) => {
      const timeA = Date.parse(a.createdAt) || 0;
      const timeB = Date.parse(b.createdAt) || 0;
      return sortOrder === 'newest' ? timeB - timeA : timeA - timeB;
    });

    return filtered;
  }, [myRecipes, deferredSearch, sortOrder]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const countLabel = recipes.length === 1 ? '1 recipe' : `${recipes.length} recipes`;

  return (
    <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
      <StatusBar style="dark" />

      {/* Top Header */}
      <View className="px-5 pt-3 pb-2.5 border-b border-border/60 bg-surface">
        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-[22px] text-text-primary tracking-tight"
        >
          Cookbook
        </Text>
      </View>

      {/* Search Bar */}
      <View className="px-5 pt-3 pb-3">
        <View className="flex-row items-center bg-surface rounded-2xl border border-border px-3.5 h-[46px]">
          <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
          <TextInput
            ref={searchInputRef}
            value={search}
            onChangeText={setSearch}
            placeholder="Search recipes..."
            placeholderTextColor={colors.textSecondary}
            style={{ fontFamily: fonts.regular }}
            className="flex-1 ml-2.5 text-[14.5px] text-text-primary h-full"
            autoCapitalize="none"
            returnKeyType="search"
            onSubmitEditing={() => {
              Keyboard.dismiss();
            }}
          />
          {Boolean(search) && (
            <TouchableOpacity
              onPress={() => setSearch('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Count, Sort & Layout Row */}
      <View className="px-5 pb-3.5 flex-row items-center justify-between">
        <Text
          style={{ fontFamily: fonts.medium }}
          className="text-[13px] text-text-secondary"
        >
          {countLabel}
        </Text>

        <View className="flex-row items-center gap-2">
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() =>
              setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))
            }
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            className="h-9 px-3 rounded-xl border border-border bg-surface flex-row items-center"
          >
            <Ionicons name="swap-vertical" size={14} color={colors.textPrimary} />
            <Text
              style={{ fontFamily: fonts.semiBold }}
              className="text-[13px] text-text-primary ml-1.5"
            >
              {sortOrder === 'newest' ? 'Newest' : 'Oldest'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() =>
              setLayoutMode((prev) => (prev === 'grid' ? 'list' : 'grid'))
            }
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityLabel={
              layoutMode === 'grid' ? 'Switch to list layout' : 'Switch to grid layout'
            }
            className="w-9 h-9 rounded-xl border border-border bg-surface items-center justify-center"
          >
            <ViewToggleIcon viewMode={layoutMode} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Feed */}
      {isLoading && !refreshing ? (
        <View className="flex-1 items-center justify-center pb-16">
          <ActivityIndicator size="large" color={colors.primaryDark} />
          <Text
            style={{ fontFamily: fonts.medium }}
            className="text-xs text-text-secondary mt-3"
          >
            Loading your cookbook...
          </Text>
        </View>
      ) : error ? (
        <View className="px-5 pt-4">
          <View className="py-14 items-center justify-center bg-surface-low rounded-2xl border border-border p-6">
            <Ionicons name="alert-circle-outline" size={32} color={colors.error || '#D64545'} />
            <Text
              style={{ fontFamily: fonts.semiBold }}
              className="text-[14px] text-text-primary mt-2"
            >
              Failed to load recipes
            </Text>
            <Text
              style={{ fontFamily: fonts.regular }}
              className="text-[12px] text-text-secondary text-center mt-1 mb-4"
            >
              {error.message}
            </Text>
            <TouchableOpacity
              onPress={() => refetch()}
              className="px-4 py-2 rounded-xl bg-primary-tint"
            >
              <Text
                style={{ fontFamily: fonts.semiBold }}
                className="text-[12px] text-primary-dark"
              >
                Retry
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <FlatList
          key={layoutMode}
          data={recipes}
          keyExtractor={(item: Recipe) => item.id}
          numColumns={layoutMode === 'grid' ? 2 : 1}
          columnWrapperStyle={layoutMode === 'grid' ? { gap: 14 } : undefined}
          renderItem={({ item }) => (
            <RecipeCard
              recipe={item}
              layout={layoutMode}
              cardWidth={layoutMode === 'grid' ? cardWidth : undefined}
              onPress={() => handleSelectRecipe(item.id)}
            />
          )}
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 2,
            paddingBottom: 92,
            flexGrow: recipes.length === 0 ? 1 : undefined,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.primaryDark}
            />
          }
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center px-6 pb-16">
              <ChefIllustration size={170} />
              {search ? (
                <Text
                  style={{ fontFamily: fonts.medium }}
                  className="text-sm text-text-secondary text-center mt-5"
                >
                  No recipes matched &quot;{search}&quot;
                </Text>
              ) : (
                <>
                  <Text
                    style={{ fontFamily: fonts.bold }}
                    className="text-base text-text-primary text-center mt-5"
                  >
                    No recipes yet
                  </Text>
                  <Text
                    style={{ fontFamily: fonts.regular }}
                    className="text-xs text-text-secondary text-center mt-1"
                  >
                    Add your first recipe to get started
                  </Text>
                </>
              )}
            </View>
          }
        />
      )}

      {/* Floating Action Button (+) */}
      {!isKeyboardVisible && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            if (onNavigateToCreate) {
              onNavigateToCreate();
            } else {
              setIsCreateModalOpen(true);
            }
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Create recipe"
          className="absolute right-5 bottom-4 w-14 h-14 rounded-[12px] bg-primary items-center justify-center"
        >
          <Ionicons name="add" size={28} color={colors.onPrimary || '#0F2A0F'} />
        </TouchableOpacity>
      )}

      {/* Fallback Modals when rendered standalone */}
      {!onSelectRecipe && selectedRecipeId && (
        <RecipeDetailScreen
          recipeId={selectedRecipeId}
          onBack={() => setSelectedRecipeId(null)}
        />
      )}

      {!onNavigateToCreate && (
        <CreateRecipeModal
          visible={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
        />
      )}
    </View>
  );
};
