import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Image,
  Keyboard,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Rect } from 'react-native-svg';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { ChefIllustration, Recipe, useMyRecipes } from '../../recipes';
import { MEAL_SLOTS, MealType } from '../types/meals.types';
import { useMealsStore } from '../store/meals.store';
import { colors, fonts } from '../../../shared/theme/tokens';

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

/**
 * Full-screen Reanimated recipe picker overlay mounted at the root window level
 * so transitions glide cleanly on the UI thread without native Android Dialog flicker.
 */
export const MealPickerModal: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const cardWidth = Math.floor((windowWidth - 40 - 14) / 2);

  const mealPicker = useMealsStore((s) => s.mealPicker);
  const closeMealPicker = useMealsStore((s) => s.closeMealPicker);

  const [isMounted, setIsMounted] = useState(false);
  const [activeMealType, setActiveMealType] = useState<MealType>(mealPicker.initialMealType);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  const progress = useSharedValue(0);
  const isClosingRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  const finishClose = useCallback(
    (afterClose?: () => void) => {
      isClosingRef.current = false;
      setIsMounted(false);
      setSearch('');
      setSelectedIds([]);
      closeMealPicker();
      afterClose?.();
    },
    [closeMealPicker]
  );

  const animateOut = useCallback(
    (afterClose?: () => void) => {
      if (isClosingRef.current) return;
      isClosingRef.current = true;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      Keyboard.dismiss();

      progress.value = withTiming(
        0,
        {
          duration: 220,
          easing: Easing.bezier(0.32, 0, 0.67, 0),
        },
        (finished) => {
          if (finished) {
            runOnJS(finishClose)(afterClose);
          }
        }
      );
    },
    [finishClose, progress]
  );

  useEffect(() => {
    if (mealPicker.visible) {
      isClosingRef.current = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      cancelAnimation(progress);
      progress.value = 0;
      setActiveMealType(mealPicker.initialMealType);
      setSelectedIds([]);
      setSearch('');
      setIsMounted(true);

      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (!isClosingRef.current) {
          progress.value = withTiming(1, {
            duration: 290,
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          });
        }
      });
    } else if (isMounted && !isClosingRef.current) {
      animateOut();
    }

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [mealPicker.visible, mealPicker.initialMealType, isMounted, animateOut, progress]);

  const handleClose = useCallback(
    (afterClose?: () => void) => {
      if (!isMounted || mealPicker.isSubmitting) return;
      animateOut(afterClose);
    },
    [animateOut, isMounted, mealPicker.isSubmitting]
  );

  useEffect(() => {
    if (!isMounted) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!mealPicker.isSubmitting) {
        handleClose();
      }
      return true;
    });
    return () => sub.remove();
  }, [isMounted, mealPicker.isSubmitting, handleClose]);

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
    if (mealPicker.isSubmitting) return;
    Keyboard.dismiss();

    if (mealPicker.mode === 'replace') {
      setSelectedIds((prev) => (prev[0] === recipeId ? [] : [recipeId]));
      return;
    }

    setSelectedIds((prev) =>
      prev.includes(recipeId) ? prev.filter((id) => id !== recipeId) : [...prev, recipeId]
    );
  };

  const handleConfirm = () => {
    if (selectedIds.length === 0 || mealPicker.isSubmitting) return;
    Keyboard.dismiss();
    mealPicker.onSelectRecipes?.(selectedIds, activeMealType);
  };

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * windowHeight }],
    borderTopLeftRadius: (1 - progress.value) * 24,
    borderTopRightRadius: (1 - progress.value) * 24,
  }));

  if (!isMounted) return null;

  const isSubmitting = mealPicker.isSubmitting;
  const countLabel =
    filteredRecipes.length === 1 ? '1 recipe' : `${filteredRecipes.length} recipes`;

  const selectedCount = selectedIds.length;
  const ctaLabel =
    mealPicker.mode === 'replace'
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
        className="mb-4"
      >
        <View
          style={{ width: cardWidth, height: cardWidth }}
          className={`rounded-2xl overflow-hidden bg-[#F3F5F0] relative ${
            isSelected ? 'border-2 border-primary' : 'border border-border/60'
          }`}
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
              <View className="w-12 h-12 rounded-full bg-surface/85 border border-border/40 items-center justify-center">
                <Ionicons
                  name="restaurant-outline"
                  size={22}
                  color={colors.textSecondary}
                />
              </View>
            </View>
          )}

          {/* Top-left selection checkbox */}
          <View
            className={`absolute top-2.5 left-2.5 w-6 h-6 rounded-[7px] items-center justify-center border ${
              isSelected
                ? 'bg-primary border-primary'
                : 'bg-surface/95 border-[#CFD6CC]'
            }`}
          >
            {isSelected && <Ionicons name="checkmark" size={14} color={colors.onPrimary} />}
          </View>

          {/* Bottom-right duration pill */}
          {totalTime > 0 && (
            <View className="absolute bottom-2.5 right-2.5 bg-surface/95 border border-border/50 rounded-full px-2.5 py-1 flex-row items-center">
              <Ionicons name="time-outline" size={11} color={colors.textPrimary} />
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
          style={{ fontFamily: fonts.semiBold }}
          className="text-[14.5px] text-text-primary mt-2 leading-5 px-0.5"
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
        className="flex-row items-center py-3 border-b border-border/40"
      >
        <View
          className={`w-14 h-14 rounded-xl overflow-hidden bg-[#F3F5F0] mr-3.5 items-center justify-center ${
            isSelected ? 'border-2 border-primary' : 'border border-border/60'
          }`}
        >
          {recipe.image && !failedImages.has(recipe.id) ? (
            <Image
              source={{ uri: recipe.image }}
              className="w-full h-full"
              resizeMode="cover"
              onError={() => setFailedImages((prev) => new Set(prev).add(recipe.id))}
            />
          ) : (
            <Ionicons name="restaurant-outline" size={19} color={colors.textSecondary} />
          )}
        </View>

        <View className="flex-1 pr-3">
          <Text
            style={{ fontFamily: fonts.semiBold }}
            className="text-[15px] text-text-primary leading-5"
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
          className={`w-6 h-6 rounded-[7px] items-center justify-center border ${
            isSelected
              ? 'bg-primary border-primary'
              : 'bg-surface border-[#CFD6CC]'
          }`}
        >
          {isSelected && <Ionicons name="checkmark" size={14} color={colors.onPrimary} />}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 85 }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          backdropStyle,
          { backgroundColor: 'rgba(15, 23, 42, 0.22)' },
        ]}
      />

      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          containerStyle,
          { paddingTop: Math.max(insets.top + 8, 16) },
        ]}
        className="bg-surface overflow-hidden"
      >
        {/* Minimal Header */}
        <View className="px-5 pt-2 pb-3 flex-row items-center justify-between">
          <Text
            style={{ fontFamily: fonts.bold }}
            className="text-[19px] text-text-primary tracking-tight flex-1 pr-3"
            numberOfLines={1}
          >
            {mealPicker.mode === 'replace' ? 'Change recipe' : 'Add recipes to meal plan'}
          </Text>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => handleClose()}
            disabled={isSubmitting}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Close recipe picker"
            className="w-9 h-9 rounded-full bg-surface-low items-center justify-center"
          >
            <Ionicons name="close" size={19} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Search Input */}
        <View className="px-5 pb-3">
          <View className="flex-row items-center bg-surface-low/65 rounded-2xl border border-border/80 px-3.5 h-[46px]">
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
        <View className="px-5 pb-3 flex-row items-center justify-between">
          <Text
            style={{ fontFamily: fonts.medium }}
            className="text-[13px] text-text-secondary"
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
            className="w-9 h-9 rounded-xl border border-border/80 bg-surface items-center justify-center"
          >
            <ViewToggleIcon viewMode={viewMode} />
          </TouchableOpacity>
        </View>

        {/* Optional compact slot selector only when "Any" was chosen */}
        {mealPicker.mode === 'add' && mealPicker.showSlotSelector && (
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
          <View className="px-5 pt-6 flex-1">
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
            initialNumToRender={8}
            windowSize={5}
            removeClippedSubviews={Platform.OS === 'android'}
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
                {mealPicker.onNavigateToCreateRecipe && !search && (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      const navigateFn = mealPicker.onNavigateToCreateRecipe;
                      handleClose(() => {
                        navigateFn?.();
                      });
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
          style={{ paddingBottom: Math.max(insets.bottom + 14, 22) }}
          className="px-5 pt-3.5 bg-surface border-t border-border/40"
        >
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={!canSubmit}
            onPress={handleConfirm}
            style={{
              backgroundColor: canSubmit ? colors.primary : '#E8EDE6',
            }}
            className="h-[52px] rounded-2xl items-center justify-center"
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Text
                style={{
                  fontFamily: fonts.bold,
                  color: canSubmit ? colors.onPrimary : '#7E887E',
                }}
                className="text-[15px]"
              >
                {ctaLabel}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
};
