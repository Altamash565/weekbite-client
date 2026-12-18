import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { useQueryClient } from '@tanstack/react-query';
import { useDeleteRecipe, useFavorites, useRecipeDetail, useToggleFavorite } from '../hooks/useRecipes';
import { useCurrentUser } from '../../auth';
import { apiClient } from '../../../shared/api/api-client';
import { fonts } from '../../../shared/theme/tokens';
import { toast } from '../../../shared/services/toast';
import { openActionSheet } from '../../../shared/services/action-sheet';
import { EditRecipeModal } from '../components/edit-recipe-modal';
import { useCollectionsStore } from '../store/collections.store';

interface RecipeDetailScreenProps {
  recipeId: string;
  onBack: () => void;
}

const formatCategory = (category: string): string => {
  if (!category) return 'Recipe';
  return category.charAt(0).toUpperCase() + category.slice(1).toLowerCase();
};

const formatDuration = (minutes: number): string => {
  if (!minutes || minutes <= 0) return '—';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMins = minutes % 60;
  return remainingMins > 0 ? `${hours}h ${remainingMins}m` : `${hours}h`;
};

export const RecipeDetailScreen: React.FC<RecipeDetailScreenProps> = ({
  recipeId,
  onBack,
}) => {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { data: user } = useCurrentUser();
  const { data: recipe, isLoading, error } = useRecipeDetail(recipeId);
  const { data: favorites = [] } = useFavorites();
  const toggleFavoriteMutation = useToggleFavorite();
  const deleteMutation = useDeleteRecipe();
  const openSaveModal = useCollectionsStore((s) => s.openSaveModal);

  const isFavorited = useMemo(() => {
    return favorites.some((f) => f.recipeId === recipeId);
  }, [favorites, recipeId]);

  // Checked ingredients for active cooking session
  const [checkedIngredients, setCheckedIngredients] = useState<Record<string, boolean>>({});

  const toggleIngredient = (key: string) => {
    setCheckedIngredients((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleBack = useCallback(() => {
    onBack();
  }, [onBack]);



  const currentUserId = user?.id || user?._id;
  const isOwner = Boolean(
    currentUserId &&
      recipe &&
      (currentUserId === recipe.createdById || currentUserId === recipe.createdBy?.id)
  );

  const handleDelete = () => {
    Alert.alert(
      'Delete Recipe',
      'Are you sure you want to permanently delete this recipe?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteMutation.mutate(recipeId, {
              onSuccess: () => {
                toast.success('Recipe Deleted', 'The recipe was permanently removed.');
                handleBack();
              },
              onError: (err) => {
                toast.error('Delete Failed', err.message || 'Could not delete recipe');
              },
            });
          },
        },
      ]
    );
  };

  const handleToggleFavorite = () => {
    if (isFavorited) {
      toggleFavoriteMutation.mutate({ recipeId, isFavorited: true });
    } else {
      openSaveModal(recipeId, recipe?.title ?? '');
    }
  };

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const handleSaveToMealPlan = () => {
    const today = new Date();
    const dateIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    const addSlot = async (mealType: 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK') => {
      try {
        await apiClient.post('/meal-plans', {
          date: dateIso,
          mealType,
          recipeId,
        });
        await queryClient.invalidateQueries({ queryKey: ['meal-plans'] });
        const label = mealType.charAt(0) + mealType.slice(1).toLowerCase();
        toast.success('Added to meal plan', `${label} • Today`);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not add to meal plan.';
        toast.error('Failed to add', message);
      }
    };

    openActionSheet({
      title: 'Save to meal plans',
      variant: 'plain',
      sections: [
        {
          type: 'rows',
          rows: [
            {
              id: 'breakfast',
              label: 'Breakfast (Today)',
              icon: 'sunny',
              onPress: () => {
                void addSlot('BREAKFAST');
              },
            },
            {
              id: 'lunch',
              label: 'Lunch (Today)',
              icon: 'restaurant',
              onPress: () => {
                void addSlot('LUNCH');
              },
            },
            {
              id: 'dinner',
              label: 'Dinner (Today)',
              icon: 'moon',
              onPress: () => {
                void addSlot('DINNER');
              },
            },
            {
              id: 'snack',
              label: 'Snack (Today)',
              icon: 'cafe',
              onPress: () => {
                void addSlot('SNACK');
              },
            },
          ],
        },
      ],
    });
  };

  const handleOpenRecipeMenu = () => {
    openActionSheet({
      title: 'Recipe options',
      variant: 'plain',
      sections: [
        {
          type: 'rows',
          rows: [
            {
              id: 'collection',
              label: 'Save to collections',
              icon: 'bookmark',
              renderIcon: () => (
                <MaterialCommunityIcons
                  name="bookmark-plus"
                  size={21}
                  color="#111611"
                />
              ),
              onPress: () => openSaveModal(recipeId, recipe?.title ?? ''),
            },
            {
              id: 'meal-plan',
              label: 'Save to meal plans',
              icon: 'calendar',
              renderIcon: () => (
                <MaterialCommunityIcons
                  name="calendar-month"
                  size={21}
                  color="#111611"
                />
              ),
              onPress: handleSaveToMealPlan,
            },
            {
              id: 'edit',
              label: 'Edit recipe',
              icon: 'pencil',
              renderIcon: () => (
                <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M11 5H6.5C4.567 5 3 6.567 3 8.5V17.5C3 19.433 4.567 21 6.5 21H15.5C17.433 21 19 19.433 19 17.5V13"
                    stroke="#111611"
                    strokeWidth={2.1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Path
                    d="M10.2 10.8L18 3A2.121 2.121 0 0 1 21 6L13.2 13.8L9.2 14.8L10.2 10.8Z"
                    stroke="#111611"
                    strokeWidth={2.1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Path
                    d="M16 5L19 8"
                    stroke="#111611"
                    strokeWidth={2.1}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              ),
              onPress: () => {
                if (!isOwner) {
                  toast.warning(
                    'Permission Denied',
                    'You can only edit recipes that you created.'
                  );
                  return;
                }
                setIsEditModalOpen(true);
              },
            },
            {
              id: 'delete',
              label: 'Delete recipe',
              icon: 'trash',
              renderIcon: () => (
                <MaterialCommunityIcons
                  name="trash-can"
                  size={21}
                  color="#111611"
                />
              ),
              onPress: () => {
                if (!isOwner) {
                  toast.warning(
                    'Permission Denied',
                    'You can only delete recipes that you created.'
                  );
                  return;
                }
                handleDelete();
              },
            },
          ],
        },
      ],
    });
  };

  // Parse multi-step instructions into clean numbered lines
  const steps = useMemo(() => {
    if (!recipe?.instructions) return [];
    return recipe.instructions
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => Boolean(s));
  }, [recipe?.instructions]);

  const totalTime = (recipe?.prepTime || 0) + (recipe?.cookTime || 0);

  return (
    <View
      style={{ paddingTop: insets.top }}
      className="flex-1 bg-white relative"
    >
      <StatusBar style="dark" />

      <View className="flex-1">
        {/* Top Navigation Bar */}
      <View className="px-5 py-3 border-b border-neutral-100 flex-row items-center justify-between bg-white z-10">
        {/* Simple Back Button */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleBack}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          className="w-9 h-9 items-center justify-center -ml-1"
        >
          <Ionicons name="arrow-back" size={24} color="#18181B" />
        </TouchableOpacity>

        {/* Page Heading (Bold Category / Title) */}
        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-base font-bold text-neutral-900 tracking-tight"
        >
          {recipe ? formatCategory(recipe.category) : 'Recipe Details'}
        </Text>

        {/* Three Dot Action Button */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleOpenRecipeMenu}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          className="w-10 h-10 rounded-[10px] bg-neutral-100 border border-neutral-200/80 items-center justify-center"
        >
          <Ionicons name="ellipsis-horizontal" size={20} color="#18181B" />
        </TouchableOpacity>
      </View>

      {/* Body Content */}
      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#1F8A1F" />
          <Text
            style={{ fontFamily: fonts.medium }}
            className="text-xs text-neutral-400 mt-3"
          >
            Loading recipe...
          </Text>
        </View>
      ) : error || !recipe ? (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="alert-circle-outline" size={36} color="#DC2626" />
          <Text
            style={{ fontFamily: fonts.bold }}
            className="text-base text-neutral-800 mt-2 text-center"
          >
            Unable to load recipe
          </Text>
          <Text
            style={{ fontFamily: fonts.regular }}
            className="text-xs text-neutral-500 mt-1 text-center"
          >
            {error?.message || 'Recipe details not found'}
          </Text>
          <TouchableOpacity
            onPress={handleBack}
            className="mt-5 px-4 py-2 bg-neutral-100 rounded-lg"
          >
            <Text style={{ fontFamily: fonts.semiBold }} className="text-xs text-neutral-800">
              Go back
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingBottom: Math.max(insets.bottom + 28, 40),
          }}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Image Banner (if available) */}
          {Boolean(recipe.image) && (
            <View className="w-full h-64 bg-neutral-100 border-b border-neutral-100">
              <Image
                source={{ uri: recipe.image! }}
                className="w-full h-full"
                resizeMode="cover"
              />
            </View>
          )}

          <View className="px-5 pt-4">
            {/* Category Heading (Bold Badge) */}
            <View className="flex-row items-center mb-2.5">
              <View className="bg-[#EBF7EB] px-3 py-1 rounded-[8px]">
                <Text
                  style={{ fontFamily: fonts.bold }}
                  className="text-xs font-bold text-[#1E7D2D] uppercase tracking-wider"
                >
                  {formatCategory(recipe.category)}
                </Text>
              </View>
            </View>

            {/* Recipe Title */}
            <Text
              style={{
                fontFamily: fonts.bold,
                fontSize: 24,
                lineHeight: 30,
                letterSpacing: -0.4,
              }}
              className="text-neutral-900 mb-4"
            >
              {recipe.title}
            </Text>

            {/* Section 1: About / Description */}
            {Boolean(recipe.description) && (
              <View className="mb-6">
                <Text
                  style={{ fontFamily: fonts.bold }}
                  className="text-base text-neutral-900 mb-2"
                >
                  About Recipe
                </Text>
                <Text
                  style={{ fontFamily: fonts.regular }}
                  className="text-sm text-neutral-600 leading-relaxed"
                >
                  {recipe.description}
                </Text>
              </View>
            )}

            {/* Section 2: Time & Servings (Eye-Catchy, Distinct Cards) */}
            <View className="mb-6">
              <Text
                style={{ fontFamily: fonts.bold }}
                className="text-base text-neutral-900 mb-3"
              >
                Time & Servings
              </Text>

              {/* 2x2 Grid of Distinct, Eye-Catchy Spec Cards */}
              <View className="gap-2.5">
                {/* Row 1: Prep & Cook */}
                <View className="flex-row gap-2.5">
                  {/* Card 1: Prep Time */}
                  <View className="flex-1 p-3.5 rounded-[16px] bg-[#F7F9F6] border border-[#E7EDE5]">
                    <View className="flex-row items-center justify-between mb-2">
                      <Text
                        style={{ fontFamily: fonts.bold }}
                        className="text-[10px] text-neutral-400 uppercase tracking-wider"
                      >
                        Prep Time
                      </Text>
                      <View className="w-5 h-5 items-end justify-center">
                        <Ionicons name="time-outline" size={17} color="#64748B" />
                      </View>
                    </View>
                    <Text
                      style={{ fontFamily: fonts.bold }}
                      className="text-[17px] text-neutral-900"
                    >
                      {formatDuration(recipe.prepTime)}
                    </Text>
                  </View>

                  {/* Card 2: Cook Time */}
                  <View className="flex-1 p-3.5 rounded-[16px] bg-[#FFFBF4] border border-[#FDECD4]">
                    <View className="flex-row items-center justify-between mb-2">
                      <Text
                        style={{ fontFamily: fonts.bold }}
                        className="text-[10px] text-neutral-400 uppercase tracking-wider"
                      >
                        Cook Time
                      </Text>
                      <View className="w-5 h-5 items-end justify-center">
                        <Ionicons name="flame-outline" size={17} color="#64748B" />
                      </View>
                    </View>
                    <Text
                      style={{ fontFamily: fonts.bold }}
                      className="text-[17px] text-neutral-900"
                    >
                      {formatDuration(recipe.cookTime)}
                    </Text>
                  </View>
                </View>

                {/* Row 2: Total Time & Servings */}
                <View className="flex-row gap-2.5">
                  {/* Card 3: Total Time */}
                  <View className="flex-1 p-3.5 rounded-[16px] bg-[#F6F8FC] border border-[#E3EAF7]">
                    <View className="flex-row items-center justify-between mb-2">
                      <Text
                        style={{ fontFamily: fonts.bold }}
                        className="text-[10px] text-neutral-400 uppercase tracking-wider"
                      >
                        Total Time
                      </Text>
                      <View className="w-5 h-5 items-end justify-center">
                        <Ionicons name="hourglass-outline" size={17} color="#64748B" />
                      </View>
                    </View>
                    <Text
                      style={{ fontFamily: fonts.bold }}
                      className="text-[17px] text-neutral-900"
                    >
                      {formatDuration(totalTime)}
                    </Text>
                  </View>

                  {/* Card 4: Servings */}
                  <View className="flex-1 p-3.5 rounded-[16px] bg-[#FBF7FB] border border-[#F3E7F3]">
                    <View className="flex-row items-center justify-between mb-2">
                      <Text
                        style={{ fontFamily: fonts.bold }}
                        className="text-[10px] text-neutral-400 uppercase tracking-wider"
                      >
                        Servings
                      </Text>
                      <View className="w-5 h-5 items-end justify-center">
                        <Ionicons name="people-outline" size={17} color="#64748B" />
                      </View>
                    </View>
                    <Text
                      style={{ fontFamily: fonts.bold }}
                      className="text-[17px] text-neutral-900"
                    >
                      {recipe.servings || 1} {recipe.servings === 1 ? 'serving' : 'servings'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Section 3: Ingredients */}
            <View className="mb-6">
              <View className="flex-row items-center justify-between mb-3">
                <Text
                  style={{ fontFamily: fonts.bold }}
                  className="text-base text-neutral-900"
                >
                  Ingredients
                </Text>
                {Boolean(recipe.ingredients && recipe.ingredients.length > 0) && (
                  <View className="bg-neutral-100 px-2.5 py-0.5 rounded-full">
                    <Text
                      style={{ fontFamily: fonts.semiBold }}
                      className="text-xs text-neutral-600"
                    >
                      {recipe.ingredients!.length} items
                    </Text>
                  </View>
                )}
              </View>

              {Boolean(recipe.ingredients && recipe.ingredients.length > 0) ? (
                <View className="bg-neutral-50/70 rounded-[16px] border border-neutral-100 divide-y divide-neutral-100 overflow-hidden">
                  {recipe.ingredients!.map((ing, idx) => {
                    const itemKey = ing.id || `${ing.name}-${idx}`;
                    const isChecked = Boolean(checkedIngredients[itemKey]);

                    return (
                      <TouchableOpacity
                        key={itemKey}
                        activeOpacity={0.65}
                        onPress={() => toggleIngredient(itemKey)}
                        className="flex-row items-center py-3 px-3.5"
                      >
                        {/* Checkbox */}
                        <View
                          className={`w-5 h-5 rounded-full border items-center justify-center mr-3 ${
                            isChecked
                              ? 'bg-primary border-primary'
                              : 'border-neutral-300 bg-white'
                          }`}
                        >
                          {isChecked && (
                            <Ionicons name="checkmark" size={12} color="#0F2A0F" />
                          )}
                        </View>

                        {/* Ingredient Text */}
                        <Text
                          style={{
                            fontFamily: isChecked ? fonts.regular : fonts.medium,
                          }}
                          className={`flex-1 text-[13.5px] ${
                            isChecked
                              ? 'text-neutral-400 line-through'
                              : 'text-neutral-800'
                          }`}
                        >
                          {ing.quantity ? `${ing.quantity} ` : ''}
                          {ing.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <View className="p-4 rounded-xl bg-neutral-50 border border-neutral-100">
                  <Text
                    style={{ fontFamily: fonts.regular }}
                    className="text-xs text-neutral-400 text-center"
                  >
                    No ingredients listed for this recipe.
                  </Text>
                </View>
              )}
            </View>

            {/* Section 4: Instructions */}
            <View className="mb-6">
              <View className="flex-row items-center justify-between mb-3">
                <Text
                  style={{ fontFamily: fonts.bold }}
                  className="text-base text-neutral-900"
                >
                  Instructions
                </Text>
                {steps.length > 0 && (
                  <View className="bg-neutral-100 px-2.5 py-0.5 rounded-full">
                    <Text
                      style={{ fontFamily: fonts.semiBold }}
                      className="text-xs text-neutral-600"
                    >
                      {steps.length} {steps.length === 1 ? 'step' : 'steps'}
                    </Text>
                  </View>
                )}
              </View>

              {steps.length > 0 ? (
                <View className="space-y-3">
                  {steps.map((step, idx) => (
                    <View key={idx} className="flex-row items-start mb-3.5">
                      {/* Step Number Circle */}
                      <View className="w-6 h-6 rounded-full bg-neutral-100 items-center justify-center mr-3 mt-0.5">
                        <Text
                          style={{ fontFamily: fonts.bold }}
                          className="text-xs text-neutral-700"
                        >
                          {idx + 1}
                        </Text>
                      </View>

                      {/* Step Description */}
                      <Text
                        style={{ fontFamily: fonts.regular }}
                        className="flex-1 text-[14px] text-neutral-800 leading-relaxed"
                      >
                        {step}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View className="p-4 rounded-xl bg-neutral-50 border border-neutral-100">
                  <Text
                    style={{ fontFamily: fonts.regular }}
                    className="text-xs text-neutral-400 text-center"
                  >
                    No instructions added for this recipe.
                  </Text>
                </View>
              )}
            </View>

            {/* Section 5: Recipe Metadata Footer */}
            {Boolean(recipe.createdBy?.name || recipe.createdAt) && (
              <View className="pt-4 pb-2 border-t border-neutral-100 flex-row items-center justify-between">
                {Boolean(recipe.createdBy?.name) && (
                  <Text
                    style={{ fontFamily: fonts.medium }}
                    className="text-xs text-neutral-400"
                  >
                    By {recipe.createdBy!.name}
                  </Text>
                )}
                {Boolean(recipe.createdAt) && (
                  <Text
                    style={{ fontFamily: fonts.regular }}
                    className="text-[11px] text-neutral-400"
                  >
                    Added {new Date(recipe.createdAt).toLocaleDateString()}
                  </Text>
                )}
              </View>
            )}
          </View>
        </ScrollView>
      )}
      </View>

      {/* Edit Recipe Modal */}
      <EditRecipeModal
        visible={isEditModalOpen}
        recipe={recipe}
        onClose={() => setIsEditModalOpen(false)}
      />
    </View>
  );
};
