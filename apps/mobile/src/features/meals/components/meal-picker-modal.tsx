import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Keyboard,
  Modal,
  RefreshControl,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect } from 'react-native-svg';
import { ChefIllustration, Recipe, useMyRecipes } from '../../recipes';
import { MEAL_SLOTS, MealType } from '../types/meals.types';
import { colors, fonts } from '../../../shared/theme/tokens';

interface MealPickerModalProps {
  visible: boolean;
  initialMealType: MealType;
  dateLabel?: string;
  mode: 'add' | 'replace';
  showSlotSelector?: boolean;
  isSubmitting?: boolean;
  onClose: () => void;
  onSelectRecipes: (recipeIds: string[], mealType: MealType) => void;
  onNavigateToCreateRecipe?: () => void;
}

function formatDuration(totalMinutes: number): string {
  if (totalMinutes >= 60) {
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${totalMinutes}m`;
}

const ViewToggleIcon: React.FC<{ viewMode: 'grid' | 'list' }> = ({ viewMode }) => {
  if (viewMode === 'list') {
    return (
      <Svg
        width={18}
        height={18}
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
      width={18}
      height={18}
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

export const MealPickerModal: React.FC<MealPickerModalProps> = ({
  visible,
  initialMealType,
  mode,
  showSlotSelector = false,
  isSubmitting = false,
  onClose,
  onSelectRecipes,
  onNavigateToCreateRecipe,
}) => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.floor((windowWidth - 40 - 14) / 2);

  const [activeMealType, setActiveMealType] = useState<MealType>(initialMealType);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (visible) {
      setActiveMealType(initialMealType);
      setSelectedIds([]);
    }
  }, [visible, initialMealType]);

  const { data: myRecipes = [], isLoading, refetch, isRefetching, error } = useMyRecipes();

  const filteredRecipes = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    if (!q) return myRecipes;

    return myRecipes.filter((recipe: Recipe) => {
      if (recipe.title.toLowerCase().includes(q)) return true;
      if (recipe.description?.toLowerCase().includes(q)) return true;
      return Boolean(recipe.ingredients?.some((ing) => ing.name.toLowerCase().includes(q)));
    });
  }, [myRecipes, deferredSearch]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const toggleRecipeSelection = (recipeId: string) => {
    if (isSubmitting) return;
    Keyboard.dismiss();

    if (mode === 'replace') {
      setSelectedIds((prev) => (prev[0] === recipeId ? [] : [recipeId]));
      return;
    }

    setSelectedIds((prev) =>
      prev.includes(recipeId) ? prev.filter((id) => id !== recipeId) : [...prev, recipeId]
    );
  };

  const handleConfirm = () => {
    if (selectedIds.length === 0 || isSubmitting) return;
    Keyboard.dismiss();
    onSelectRecipes(selectedIds, activeMealType);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setSearch('');
    setSelectedIds([]);
    onClose();
  };

  const countLabel =
    filteredRecipes.length === 1 ? '1 recipe' : `${filteredRecipes.length} recipes`;

  const selectedCount = selectedIds.length;
  const ctaLabel =
    mode === 'replace'
      ? 'Save recipe'
      : `Add ${selectedCount} ${selectedCount === 1 ? 'recipe' : 'recipes'}`;
  const canSubmit = selectedCount > 0 && !isSubmitting;

  const renderGridItem = ({ item: recipe }: { item: Recipe }) => {
    const totalTime = (recipe.prepTime || 0) + (recipe.cookTime || 0);
    const isSelected = selectedSet.has(recipe.id);

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        disabled={isSubmitting}
        onPress={() => toggleRecipeSelection(recipe.id)}
        style={{ width: cardWidth }}
        className="mb-5"
      >
        <View
          style={{ width: cardWidth, height: cardWidth }}
          className="rounded-2xl overflow-hidden bg-surface-low border border-border/50 relative"
        >
          {recipe.image && !failedImages.has(recipe.id) ? (
            <Image
              source={{ uri: recipe.image }}
              className="w-full h-full"
              resizeMode="cover"
              onError={() => setFailedImages((prev) => new Set(prev).add(recipe.id))}
            />
          ) : (
            <View className="w-full h-full items-center justify-center">
              <Ionicons name="restaurant-outline" size={28} color={colors.textSecondary} />
            </View>
          )}

          {/* Top-left selection checkbox */}
          <View
            className={`absolute top-2.5 left-2.5 w-6 h-6 rounded-[6px] items-center justify-center border ${
              isSelected
                ? 'bg-primary border-primary'
                : 'bg-surface border-border/70'
            }`}
          >
            {isSelected && <Ionicons name="checkmark" size={15} color={colors.onPrimary} />}
          </View>

          {/* Bottom-right duration pill */}
          {totalTime > 0 && (
            <View className="absolute bottom-2.5 right-2.5 bg-surface rounded-full px-2.5 py-1 flex-row items-center">
              <Ionicons name="time-outline" size={12} color={colors.textPrimary} />
              <Text
                style={{ fontFamily: fonts.semiBold }}
                className="text-[11px] text-text-primary ml-1"
              >
                {formatDuration(totalTime)}
              </Text>
            </View>
          )}
        </View>

        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-[15px] text-text-primary mt-2 leading-5"
          numberOfLines={2}
        >
          {recipe.title}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderListItem = ({ item: recipe }: { item: Recipe }) => {
    const totalTime = (recipe.prepTime || 0) + (recipe.cookTime || 0);
    const isSelected = selectedSet.has(recipe.id);

    return (
      <TouchableOpacity
        activeOpacity={0.82}
        disabled={isSubmitting}
        onPress={() => toggleRecipeSelection(recipe.id)}
        className="flex-row items-center py-2.5 mb-2"
      >
        <View className="w-16 h-16 rounded-xl overflow-hidden bg-surface-low border border-border/50 mr-3.5 items-center justify-center">
          {recipe.image && !failedImages.has(recipe.id) ? (
            <Image
              source={{ uri: recipe.image }}
              className="w-full h-full"
              resizeMode="cover"
              onError={() => setFailedImages((prev) => new Set(prev).add(recipe.id))}
            />
          ) : (
            <Ionicons name="restaurant-outline" size={20} color={colors.textSecondary} />
          )}
        </View>

        <View className="flex-1 pr-3">
          <Text
            style={{ fontFamily: fonts.bold }}
            className="text-[15px] text-text-primary"
            numberOfLines={2}
          >
            {recipe.title}
          </Text>
          {totalTime > 0 && (
            <View className="flex-row items-center mt-1">
              <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
              <Text
                style={{ fontFamily: fonts.medium }}
                className="text-xs text-text-secondary ml-1"
              >
                {formatDuration(totalTime)}
              </Text>
            </View>
          )}
        </View>

        <View
          className={`w-6 h-6 rounded-[6px] items-center justify-center border ${
            isSelected
              ? 'bg-primary border-primary'
              : 'bg-surface border-border'
          }`}
        >
          {isSelected && <Ionicons name="checkmark" size={15} color={colors.onPrimary} />}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View className="flex-1 bg-surface" style={{ paddingTop: insets.top }}>
        {/* Minimal Header */}
        <View className="px-5 pt-3.5 pb-3 flex-row items-center justify-between">
          <Text
            style={{ fontFamily: fonts.bold }}
            className="text-[20px] text-text-primary tracking-tight flex-1 pr-3"
            numberOfLines={1}
          >
            {mode === 'replace' ? 'Change recipe' : 'Add recipes to meal plan'}
          </Text>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleClose}
            disabled={isSubmitting}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel="Close recipe picker"
            className="w-9 h-9 items-center justify-center -mr-1.5"
          >
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Search Input */}
        <View className="px-5 pb-3">
          <View className="flex-row items-center bg-surface rounded-xl border border-border px-3.5 h-[46px]">
            <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search recipes..."
              placeholderTextColor={colors.textSecondary}
              style={{ fontFamily: fonts.regular }}
              className="flex-1 ml-2.5 text-[14.5px] text-text-primary h-full"
              autoCapitalize="none"
              returnKeyType="search"
              onSubmitEditing={() => Keyboard.dismiss()}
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

        {/* Count & View Mode Row */}
        <View className="px-5 pb-3.5 flex-row items-center justify-between">
          <Text
            style={{ fontFamily: fonts.medium }}
            className="text-[13.5px] text-text-secondary"
          >
            {countLabel}
          </Text>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setViewMode((prev) => (prev === 'grid' ? 'list' : 'grid'))}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel={
              viewMode === 'grid' ? 'Switch to list layout' : 'Switch to grid layout'
            }
            className="w-10 h-9 rounded-xl border border-border bg-surface items-center justify-center"
          >
            <ViewToggleIcon viewMode={viewMode} />
          </TouchableOpacity>
        </View>

        {/* Optional compact slot selector only when "Any" was chosen */}
        {mode === 'add' && showSlotSelector && (
          <View className="px-5 pb-3 flex-row gap-2">
            {MEAL_SLOTS.map((slot) => {
              const isSelected = activeMealType === slot.type;
              return (
                <TouchableOpacity
                  key={slot.type}
                  activeOpacity={0.75}
                  onPress={() => setActiveMealType(slot.type)}
                  className={`flex-1 py-1.5 rounded-xl border items-center justify-center ${
                    isSelected
                      ? 'bg-primary border-primary'
                      : 'bg-surface border-border'
                  }`}
                >
                  <Text
                    style={{ fontFamily: isSelected ? fonts.bold : fonts.medium }}
                    className={`text-xs ${
                      isSelected ? 'text-on-primary' : 'text-text-secondary'
                    }`}
                    numberOfLines={1}
                  >
                    {slot.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Recipes Content */}
        {isLoading ? (
          <View className="flex-1 items-center justify-center pb-12">
            <ActivityIndicator size="large" color={colors.primaryDark} />
            <Text
              style={{ fontFamily: fonts.medium }}
              className="text-xs text-text-secondary mt-3"
            >
              Loading your recipes...
            </Text>
          </View>
        ) : error ? (
          <View className="px-5 pt-6">
            <View className="py-12 items-center justify-center bg-surface-low rounded-2xl border border-border p-6">
              <Ionicons name="alert-circle-outline" size={32} color={colors.error} />
              <Text
                style={{ fontFamily: fonts.semiBold }}
                className="text-sm text-text-primary mt-2"
              >
                Could not load recipes
              </Text>
              <Text
                style={{ fontFamily: fonts.regular }}
                className="text-xs text-text-secondary text-center mt-1 mb-4"
              >
                {error.message}
              </Text>
              <TouchableOpacity
                onPress={() => refetch()}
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
            key={viewMode}
            data={filteredRecipes}
            keyExtractor={(item) => item.id}
            numColumns={viewMode === 'grid' ? 2 : 1}
            columnWrapperStyle={viewMode === 'grid' ? { gap: 14 } : undefined}
            renderItem={viewMode === 'grid' ? renderGridItem : renderListItem}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 2,
              paddingBottom: 24,
              flexGrow: filteredRecipes.length === 0 ? 1 : undefined,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={() => {
                  void refetch();
                }}
                tintColor={colors.primaryDark}
              />
            }
            ListEmptyComponent={
              <View className="flex-1 py-12 items-center justify-center px-6">
                <ChefIllustration size={140} />
                <Text
                  style={{ fontFamily: fonts.bold }}
                  className="text-base text-text-primary text-center mt-4"
                >
                  {search ? 'No matching recipes' : 'Your cookbook is empty'}
                </Text>
                <Text
                  style={{ fontFamily: fonts.regular }}
                  className="text-xs text-text-secondary text-center mt-1 mb-4 max-w-[240px]"
                >
                  {search
                    ? 'Try another search term.'
                    : 'Create your first recipe to start planning weekly meals.'}
                </Text>
                {onNavigateToCreateRecipe && !search && (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      handleClose();
                      onNavigateToCreateRecipe();
                    }}
                    className="h-[48px] px-5 rounded-xl bg-primary items-center justify-center"
                  >
                    <Text
                      style={{ fontFamily: fonts.semiBold }}
                      className="text-sm text-on-primary"
                    >
                      Create Recipe
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            }
          />
        )}

        {/* Bottom Confirm CTA */}
        <View
          style={{ paddingBottom: Math.max(insets.bottom + 12, 20) }}
          className="px-5 pt-3 bg-surface border-t border-border/50"
        >
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={!canSubmit}
            onPress={handleConfirm}
            style={{ opacity: canSubmit ? 1 : 0.48 }}
            className="h-[50px] rounded-xl bg-primary items-center justify-center"
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Text
                style={{ fontFamily: fonts.bold }}
                className="text-[15px] text-on-primary"
              >
                {ctaLabel}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};
