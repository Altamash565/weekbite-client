import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
import { useMyRecipes } from '../../recipes';
import {
  useCreateMealPlansBatch,
  useDeleteMealPlan,
  useMealPlans,
  useUpdateMealPlan,
} from '../hooks/useMeals';
import { useMealsStore } from '../store/meals.store';
import {
  MEAL_SLOTS,
  MealPlan,
  MealPlanRecipeSummary,
  MealType,
} from '../types/meals.types';
import {
  addDays,
  formatIsoDate,
  formatWeekRangeLabel,
  getSundayOfWeek,
  getWeekDays,
  normalizePlanDate,
  parseIsoDate,
} from '../utils/date.utils';
import { colors, fonts } from '../../../shared/theme/tokens';
import { toast } from '../../../shared/services/toast';
import { openActionSheet } from '../../../shared/services/action-sheet';

const MEAL_TYPE_LABELS: Record<MealType, string> = {
  BREAKFAST: 'Breakfast',
  LUNCH: 'Lunch',
  DINNER: 'Dinner',
  SNACK: 'Snack',
};

interface MealPlanDetailScreenProps {
  initialWeekStartIso: string;
  onBack: () => void;
  onSelectRecipe: (recipeId: string) => void;
  onNavigateToCreateRecipe: () => void;
}

export const MealPlanDetailScreen: React.FC<MealPlanDetailScreenProps> = ({
  initialWeekStartIso,
  onBack,
  onSelectRecipe,
  onNavigateToCreateRecipe,
}) => {
  const insets = useSafeAreaInsets();
  const today = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => formatIsoDate(today), [today]);

  const [currentSunday, setCurrentSunday] = useState<Date>(() =>
    getSundayOfWeek(initialWeekStartIso ? parseIsoDate(initialWeekStartIso) : today)
  );
  const currentWeekIso = useMemo(() => formatIsoDate(currentSunday), [currentSunday]);
  const weekDays = useMemo(() => getWeekDays(currentSunday, todayIso), [currentSunday, todayIso]);
  const weekRangeLabel = useMemo(() => formatWeekRangeLabel(currentSunday), [currentSunday]);

  const customPlans = useMealsStore((s) => s.customPlans);
  const renamePlanMeta = useMealsStore((s) => s.renamePlanMeta);
  const openPlanModal = useMealsStore((s) => s.openPlanModal);
  const openMealTypeSheet = useMealsStore((s) => s.openMealTypeSheet);
  const openMealPicker = useMealsStore((s) => s.openMealPicker);
  const setMealPickerSubmitting = useMealsStore((s) => s.setMealPickerSubmitting);
  const closeMealPicker = useMealsStore((s) => s.closeMealPicker);
  const planTitle = customPlans[currentWeekIso]?.title || 'My meal plan';

  const [refreshing, setRefreshing] = useState(false);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  const {
    data: mealPlans = [],
    isLoading,
    refetch,
    error,
  } = useMealPlans({
    startDate: weekDays[0].iso,
    endDate: weekDays[6].iso,
  });

  const { data: myRecipes = [], refetch: refetchRecipes } = useMyRecipes();
  const createBatchMutation = useCreateMealPlansBatch();
  const updateMutation = useUpdateMealPlan();
  const deleteMutation = useDeleteMealPlan();

  useEffect(() => {
    setMealPickerSubmitting(createBatchMutation.isPending || updateMutation.isPending);
  }, [createBatchMutation.isPending, updateMutation.isPending, setMealPickerSubmitting]);

  const recipesById = useMemo(() => {
    const map = new Map<string, MealPlanRecipeSummary>();
    for (const r of myRecipes) {
      map.set(r.id, {
        id: r.id,
        title: r.title,
        description: r.description,
        image: r.image,
        prepTime: r.prepTime,
        cookTime: r.cookTime,
        servings: r.servings,
        category: r.category,
      });
    }
    return map;
  }, [myRecipes]);

  const plansByDate = useMemo(() => {
    const map = new Map<string, MealPlan[]>();
    const order: Record<MealType, number> = {
      BREAKFAST: 0,
      LUNCH: 1,
      DINNER: 2,
      SNACK: 3,
    };

    for (const plan of mealPlans) {
      const iso = normalizePlanDate(plan.date);
      if (!iso) continue;
      const list = map.get(iso) || [];
      list.push(plan);
      map.set(iso, list);
    }

    for (const [iso, list] of map.entries()) {
      list.sort((a, b) => (order[a.mealType] ?? 9) - (order[b.mealType] ?? 9));
      map.set(iso, list);
    }

    return map;
  }, [mealPlans]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetch(), refetchRecipes()]);
    setRefreshing(false);
  };

  const handleShareWeek = async () => {
    const lines: string[] = [`${planTitle} (${weekRangeLabel})`, ''];
    let count = 0;

    for (const day of weekDays) {
      const dayPlans = plansByDate.get(day.iso) || [];
      if (dayPlans.length === 0) continue;
      lines.push(`${day.fullDay}, ${day.monthLabel} ${day.dayNumber}:`);
      for (const p of dayPlans) {
        const title = p.recipe?.title || recipesById.get(p.recipeId)?.title || 'Planned Recipe';
        lines.push(`  • ${MEAL_TYPE_LABELS[p.mealType]}: ${title}`);
        count++;
      }
      lines.push('');
    }

    if (count === 0) {
      toast.info('Nothing Planned Yet', 'Add meals to a day before sharing.');
      return;
    }

    try {
      await Share.share({ message: lines.join('\n').trim() });
    } catch {
      toast.error('Share Failed', 'Could not open share sheet.');
    }
  };

  const openPlanMenu = () => {
    openActionSheet({
      sections: [
        {
          type: 'rows',
          rows: [
            {
              id: 'rename',
              label: 'Rename Meal Plan',
              icon: 'create-outline',
              onPress: () =>
                openPlanModal({
                  mode: 'edit',
                  initialTitle: planTitle,
                  onSubmit: (newTitle) => renamePlanMeta(currentWeekIso, newTitle),
                }),
            },
          ],
        },
        {
          type: 'rows',
          rows: [
            {
              id: 'clear',
              label: 'Clear Week’s Meals',
              icon: 'trash-outline',
              destructive: true,
              onPress: handleClearWeek,
            },
          ],
        },
      ],
    });
  };

  const openMealItemMenu = (plan: MealPlan) => {
    const title = plan.recipe?.title || recipesById.get(plan.recipeId)?.title;
    openActionSheet({
      title,
      sections: [
        {
          type: 'rows',
          rows: [
            {
              id: 'view',
              label: 'View Recipe',
              icon: 'book-outline',
              onPress: () => onSelectRecipe(plan.recipeId),
            },
            {
              id: 'change',
              label: 'Change Recipe',
              icon: 'swap-horizontal-outline',
              onPress: () => {
                openMealPicker({
                  initialMealType: plan.mealType,
                  mode: 'replace',
                  showSlotSelector: false,
                  onNavigateToCreateRecipe,
                  onSelectRecipes: (recipeIds) => {
                    if (!recipeIds[0]) return;
                    updateMutation.mutate(
                      { id: plan.id, data: { recipeId: recipeIds[0] } },
                      {
                        onSuccess: () => closeMealPicker(),
                      }
                    );
                  },
                });
              },
            },
          ],
        },
        {
          type: 'slots',
          title: 'Move to Meal Slot',
          options: MEAL_SLOTS.map((slot) => ({
            id: slot.type,
            label: slot.label,
            active: plan.mealType === slot.type,
            onPress: () => updateMutation.mutate({ id: plan.id, data: { mealType: slot.type } }),
          })),
        },
        {
          type: 'rows',
          rows: [
            {
              id: 'remove',
              label: 'Remove from Day',
              icon: 'trash-outline',
              destructive: true,
              onPress: () => handleDeletePlan(plan),
            },
          ],
        },
      ],
    });
  };

  const handleClearWeek = () => {
    if (mealPlans.length === 0) {
      toast.info('Week Already Empty', 'No scheduled meals to clear.');
      return;
    }

    Alert.alert(
      'Clear Week',
      `Remove all ${mealPlans.length} planned ${mealPlans.length === 1 ? 'meal' : 'meals'} for ${weekRangeLabel}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            try {
              await Promise.all(mealPlans.map((p) => deleteMutation.mutateAsync(p.id)));
            } catch {
              // Toast handled by hook
            }
          },
        },
      ]
    );
  };

  const handleOpenAddForDay = (dateIso: string, _dateLabel?: string) => {
    openMealTypeSheet((selection) => {
      const isAny = selection === 'ANY';
      const dayPlans = plansByDate.get(dateIso) || [];
      const usedTypes = new Set(dayPlans.map((p) => p.mealType));
      const initialMealType = isAny
        ? MEAL_SLOTS.find((slot) => !usedTypes.has(slot.type))?.type || 'DINNER'
        : selection;

      openMealPicker({
        initialMealType,
        mode: 'add',
        showSlotSelector: isAny,
        onNavigateToCreateRecipe,
        onSelectRecipes: (recipeIds, mealType) => {
          createBatchMutation.mutate(
            recipeIds.map((recipeId) => ({
              date: dateIso,
              mealType,
              recipeId,
            })),
            {
              onSuccess: () => closeMealPicker(),
            }
          );
        },
      });
    });
  };

  const handleDeletePlan = (plan: MealPlan) => {
    const title = plan.recipe?.title || recipesById.get(plan.recipeId)?.title || 'this meal';
    Alert.alert('Remove Meal', `Remove "${title}" from this day?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => deleteMutation.mutate(plan.id),
      },
    ]);
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <StatusBar style="dark" />

      {/* Top Navigation Bar matching RecipeDetailScreen */}
      <View className="px-5 py-3 border-b border-border flex-row items-center justify-between bg-surface">
        <View className="flex-row items-center flex-1 pr-3">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={onBack}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            className="w-9 h-9 items-center justify-center -ml-1 mr-2"
          >
            <Ionicons name="arrow-back" size={23} color={colors.textPrimary} />
          </TouchableOpacity>
          <Text
            style={{ fontFamily: fonts.bold }}
            className="text-[18px] text-text-primary tracking-tight flex-1"
            numberOfLines={1}
          >
            {planTitle}
          </Text>
        </View>

        <View className="flex-row items-center gap-1">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={handleShareWeek}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Share meal plan"
            className="w-10 h-10 rounded-xl items-center justify-center"
          >
            <Ionicons name="share-social-outline" size={20} color={colors.textPrimary} />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={openPlanMenu}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Meal plan options"
            className="w-10 h-10 rounded-xl items-center justify-center"
          >
            <Ionicons name="ellipsis-vertical" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Week Range Navigator matching reference UI */}
      <View className="px-5 pt-3.5 pb-3 flex-row items-center justify-between">
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setCurrentSunday((prev) => addDays(prev, -7))}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Previous week"
          className="w-11 h-11 rounded-xl bg-surface border border-border items-center justify-center"
        >
          <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setCurrentSunday(getSundayOfWeek(today))}
          className="flex-1 mx-3 h-11 rounded-xl bg-surface border border-border flex-row items-center justify-center px-3"
        >
          <Ionicons name="calendar-outline" size={16} color={colors.textPrimary} />
          <Text
            style={{ fontFamily: fonts.semiBold }}
            className="text-[13.5px] text-text-primary ml-2"
            numberOfLines={1}
          >
            {weekRangeLabel}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => setCurrentSunday((prev) => addDays(prev, 7))}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Next week"
          className="w-11 h-11 rounded-xl bg-surface border border-border items-center justify-center"
        >
          <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {/* 7 Day Cards */}
      {isLoading && !refreshing ? (
        <View className="flex-1 items-center justify-center pb-16">
          <ActivityIndicator size="large" color={colors.primaryDark} />
          <Text
            style={{ fontFamily: fonts.medium }}
            className="text-xs text-text-secondary mt-3"
          >
            Loading week plan...
          </Text>
        </View>
      ) : (
        <ScrollView
          className="flex-1 px-5"
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 24, 32) }}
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
                Failed to load meal plan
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
          ) : (
            weekDays.map((day) => {
              const dayPlans = plansByDate.get(day.iso) || [];
              const hasMeals = dayPlans.length > 0;
              const heading = day.isToday
                ? `Today - ${day.fullDay}, ${day.dayNumber}`
                : `${day.fullDay}, ${day.dayNumber}`;
              const dateLabel = `${day.shortDay}, ${day.monthLabel} ${day.dayNumber}`;

              return (
                <View
                  key={day.iso}
                  className={`bg-surface rounded-2xl border border-border p-4 mb-3 ${
                    !hasMeals ? 'min-h-[82px] justify-center' : ''
                  }`}
                >
                  {/* Day Header Row */}
                  <View className="flex-row items-center justify-between">
                    <Text
                      style={{
                        fontFamily: day.isToday
                          ? fonts.bold
                          : hasMeals
                          ? fonts.semiBold
                          : fonts.medium,
                      }}
                      className={`text-[15.5px] flex-1 pr-2 ${
                        day.isToday || hasMeals ? 'text-text-primary' : 'text-text-secondary'
                      }`}
                    >
                      {heading}
                    </Text>

                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => handleOpenAddForDay(day.iso, dateLabel)}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      accessibilityLabel={`Add meal for ${heading}`}
                      className="w-9 h-9 rounded-xl items-center justify-center"
                    >
                      <Ionicons
                        name="add"
                        size={22}
                        color={day.isToday ? colors.textPrimary : colors.textSecondary}
                      />
                    </TouchableOpacity>
                  </View>

                  {/* Planned Meals inside Day Card */}
                  {hasMeals && (
                    <View className="mt-2.5 pt-2.5 border-t border-border/70">
                      {dayPlans.map((plan, idx) => {
                        const recipe = plan.recipe || recipesById.get(plan.recipeId);
                        const totalTime = recipe
                          ? (recipe.prepTime || 0) + (recipe.cookTime || 0)
                          : 0;
                        const isLast = idx === dayPlans.length - 1;

                        return (
                          <TouchableOpacity
                            key={plan.id}
                            activeOpacity={0.78}
                            onPress={() => onSelectRecipe(plan.recipeId)}
                            className={`flex-row items-center py-2 ${
                              !isLast ? 'border-b border-border/50 mb-1 pb-2.5' : ''
                            }`}
                          >
                            <View className="w-12 h-12 rounded-xl overflow-hidden bg-surface-low border border-border/60 mr-3 items-center justify-center">
                              {recipe?.image && !failedImages.has(plan.id) ? (
                                <Image
                                  source={{ uri: recipe.image }}
                                  className="w-full h-full"
                                  resizeMode="cover"
                                  onError={() =>
                                    setFailedImages((prev) => new Set(prev).add(plan.id))
                                  }
                                />
                              ) : (
                                <Ionicons
                                  name="restaurant-outline"
                                  size={18}
                                  color={colors.textSecondary}
                                />
                              )}
                            </View>

                            <View className="flex-1 pr-2">
                              <Text
                                style={{ fontFamily: fonts.bold }}
                                className="text-[14.5px] text-text-primary mb-0.5"
                                numberOfLines={1}
                              >
                                {recipe?.title || 'Planned Recipe'}
                              </Text>
                              <View className="flex-row items-center">
                                <View className="bg-primary-tint px-2 py-0.5 rounded mr-2">
                                  <Text
                                    style={{ fontFamily: fonts.semiBold }}
                                    className="text-[10px] text-primary-dark"
                                  >
                                    {MEAL_TYPE_LABELS[plan.mealType]}
                                  </Text>
                                </View>
                                {totalTime > 0 && (
                                  <Text
                                    style={{ fontFamily: fonts.medium }}
                                    className="text-xs text-text-secondary"
                                  >
                                    {totalTime}m
                                  </Text>
                                )}
                              </View>
                            </View>

                            <TouchableOpacity
                              activeOpacity={0.7}
                              onPress={() => openMealItemMenu(plan)}
                              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                              className="w-9 h-9 rounded-xl bg-surface-low items-center justify-center"
                            >
                              <Ionicons
                                name="ellipsis-horizontal"
                                size={17}
                                color={colors.textPrimary}
                              />
                            </TouchableOpacity>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
};
