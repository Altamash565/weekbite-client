import React, { useDeferredValue, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  CategoryChips,
  ChefIllustration,
  Recipe,
  RecipeCategory,
  useMyRecipes,
} from '../../recipes';
import { MEAL_SLOTS, MealType } from '../types/meals.types';
import { colors, fonts } from '../../../shared/theme/tokens';

interface MealPickerModalProps {
  visible: boolean;
  initialMealType: MealType;
  dateLabel: string;
  mode: 'add' | 'replace';
  existingByType?: Partial<Record<MealType, Set<string>>>;
  isSubmitting?: boolean;
  onClose: () => void;
  onSelectRecipe: (recipeId: string, mealType: MealType) => void;
  onNavigateToCreateRecipe?: () => void;
}

const MEAL_TYPE_LABELS: Record<MealType, string> = {
  BREAKFAST: 'Breakfast',
  LUNCH: 'Lunch',
  DINNER: 'Dinner',
  SNACK: 'Snack',
};

export const MealPickerModal: React.FC<MealPickerModalProps> = ({
  visible,
  initialMealType,
  dateLabel,
  mode,
  existingByType,
  isSubmitting = false,
  onClose,
  onSelectRecipe,
  onNavigateToCreateRecipe,
}) => {
  const insets = useSafeAreaInsets();
  const [activeMealType, setActiveMealType] = useState<MealType>(initialMealType);
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<string>('ALL');
  const [selectedCategoryValue, setSelectedCategoryValue] = useState<RecipeCategory | undefined>(
    undefined
  );
  const [pendingRecipeId, setPendingRecipeId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  React.useEffect(() => {
    if (visible) {
      setActiveMealType(initialMealType);
    }
  }, [visible, initialMealType]);

  const { data: myRecipes = [], isLoading, refetch, isRefetching, error } = useMyRecipes();

  const filteredRecipes = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return myRecipes.filter((recipe: Recipe) => {
      if (selectedCategoryValue && recipe.category !== selectedCategoryValue) {
        return false;
      }
      if (!q) return true;
      if (recipe.title.toLowerCase().includes(q)) return true;
      if (recipe.description?.toLowerCase().includes(q)) return true;
      return Boolean(recipe.ingredients?.some((ing) => ing.name.toLowerCase().includes(q)));
    });
  }, [myRecipes, deferredSearch, selectedCategoryValue]);

  const handleChooseRecipe = (recipeId: string) => {
    if (isSubmitting) return;
    Keyboard.dismiss();
    setPendingRecipeId(recipeId);
    onSelectRecipe(recipeId, activeMealType);
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setSearch('');
    setSelectedCategoryKey('ALL');
    setSelectedCategoryValue(undefined);
    setPendingRecipeId(null);
    onClose();
  };

  const mealLabel = MEAL_TYPE_LABELS[activeMealType];
  const existingRecipeIds = existingByType?.[activeMealType];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        {/* Header Bar */}
        <View className="flex-row items-center justify-between px-5 py-3 border-b border-border bg-surface">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleClose}
            disabled={isSubmitting}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            className="w-10 h-10 rounded-full bg-background border border-border items-center justify-center"
          >
            <Ionicons name="close" size={18} color={colors.textPrimary} />
          </TouchableOpacity>

          <View className="items-center flex-1 px-3">
            <Text className="font-bold text-base text-text-primary" numberOfLines={1}>
              {mode === 'replace' ? `Change ${mealLabel}` : `Add to ${mealLabel}`}
            </Text>
            <Text className="font-regular text-xs text-text-secondary" numberOfLines={1}>
              {dateLabel}
            </Text>
          </View>

          {onNavigateToCreateRecipe ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                handleClose();
                onNavigateToCreateRecipe();
              }}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              className="px-3 py-1.5 rounded-full bg-primary-tint border border-primary-dark/20"
            >
              <Text className="font-semibold text-xs text-primary-dark">+ New</Text>
            </TouchableOpacity>
          ) : (
            <View className="w-10" />
          )}
        </View>

        {/* Meal Slot Selector (when adding) */}
        {mode === 'add' && (
          <View className="px-5 pt-3 flex-row gap-2">
            {MEAL_SLOTS.map((slot) => {
              const isSelected = activeMealType === slot.type;
              return (
                <TouchableOpacity
                  key={slot.type}
                  activeOpacity={0.75}
                  onPress={() => setActiveMealType(slot.type)}
                  className={`flex-1 py-2 rounded-xl border items-center justify-center ${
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

        {/* Search Input */}
        <View className="px-5 pt-3 pb-2.5">
          <View className="flex-row items-center bg-surface rounded-2xl border border-border px-3.5 h-[48px]">
            <Ionicons name="search-outline" size={17} color={colors.textSecondary} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search your recipes or ingredients..."
              placeholderTextColor={colors.textSecondary}
              className="flex-1 ml-2 text-sm font-regular text-text-primary h-full"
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

        {/* Category Filter Chips */}
        <CategoryChips
          selectedCategoryKey={selectedCategoryKey}
          onSelectCategory={(key, val) => {
            setSelectedCategoryKey(key);
            setSelectedCategoryValue(val);
          }}
        />

        {/* Recipe Picker List */}
        {isLoading ? (
          <View className="flex-1 items-center justify-center pb-12">
            <ActivityIndicator size="large" color={colors.primaryDark} />
            <Text
              style={{ fontFamily: fonts.medium }}
              className="text-xs text-text-secondary mt-3"
            >
              Loading your cookbook...
            </Text>
          </View>
        ) : (
          <ScrollView
            className="flex-1 px-5"
            contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 24, 32) }}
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
          >
            {error ? (
              <View className="py-12 items-center justify-center bg-surface rounded-2xl border border-border p-6 mt-2">
                <Ionicons name="alert-circle-outline" size={32} color={colors.error} />
                <Text className="font-semibold text-sm text-text-primary mt-2">
                  Could not load recipes
                </Text>
                <Text className="font-regular text-xs text-text-secondary text-center mt-1 mb-4">
                  {error.message}
                </Text>
                <TouchableOpacity
                  onPress={() => refetch()}
                  className="px-4 py-2 rounded-xl bg-primary-tint"
                >
                  <Text className="font-semibold text-xs text-primary-dark">Retry</Text>
                </TouchableOpacity>
              </View>
            ) : filteredRecipes.length === 0 ? (
              <View className="py-12 items-center justify-center px-6">
                <ChefIllustration size={140} />
                <Text
                  style={{ fontFamily: fonts.bold }}
                  className="text-base text-text-primary text-center mt-4"
                >
                  {search || selectedCategoryValue ? 'No matching recipes' : 'Your cookbook is empty'}
                </Text>
                <Text
                  style={{ fontFamily: fonts.regular }}
                  className="text-xs text-text-secondary text-center mt-1 mb-4 max-w-[240px]"
                >
                  {search || selectedCategoryValue
                    ? 'Try another search term or category filter.'
                    : 'Create your first recipe to start planning weekly meals.'}
                </Text>
                {onNavigateToCreateRecipe && !search && !selectedCategoryValue && (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      handleClose();
                      onNavigateToCreateRecipe();
                    }}
                    className="h-[48px] px-5 rounded-xl bg-primary items-center justify-center"
                  >
                    <Text className="font-semibold text-sm text-on-primary">Create Recipe</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              filteredRecipes.map((recipe) => {
                const totalTime = recipe.prepTime + recipe.cookTime;
                const isAlreadyInSlot = Boolean(existingRecipeIds?.has(recipe.id));
                const isThisPending = isSubmitting && pendingRecipeId === recipe.id;

                return (
                  <TouchableOpacity
                    key={recipe.id}
                    activeOpacity={0.8}
                    disabled={isSubmitting}
                    onPress={() => handleChooseRecipe(recipe.id)}
                    className="bg-surface rounded-2xl border border-border p-3.5 mb-3 flex-row items-center"
                  >
                    <View className="w-16 h-16 rounded-xl overflow-hidden bg-surface-low mr-3 items-center justify-center border border-border/60">
                      {recipe.image && !failedImages.has(recipe.id) ? (
                        <Image
                          source={{ uri: recipe.image }}
                          className="w-full h-full"
                          resizeMode="cover"
                          onError={() =>
                            setFailedImages((prev) => new Set(prev).add(recipe.id))
                          }
                        />
                      ) : (
                        <Ionicons name="restaurant-outline" size={22} color={colors.textSecondary} />
                      )}
                    </View>

                    <View className="flex-1 pr-2">
                      <View className="flex-row items-center mb-1">
                        <View className="bg-primary-tint px-2 py-0.5 rounded mr-2">
                          <Text className="font-semibold text-[9px] text-primary-dark uppercase tracking-wider">
                            {recipe.category}
                          </Text>
                        </View>
                        <Text className="font-medium text-xs text-text-secondary">
                          {totalTime} mins
                        </Text>
                      </View>

                      <Text className="font-bold text-base text-text-primary mb-0.5" numberOfLines={1}>
                        {recipe.title}
                      </Text>

                      <Text className="font-regular text-xs text-text-secondary" numberOfLines={1}>
                        {recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}
                        {isAlreadyInSlot ? ' • Already in slot' : ''}
                      </Text>
                    </View>

                    <View className="w-10 h-10 rounded-full bg-primary-tint items-center justify-center">
                      {isThisPending ? (
                        <ActivityIndicator size="small" color={colors.primaryDark} />
                      ) : (
                        <Ionicons
                          name={isAlreadyInSlot ? 'checkmark' : 'add'}
                          size={20}
                          color={colors.primaryDark}
                        />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        )}
      </View>
    </Modal>
  );
};
