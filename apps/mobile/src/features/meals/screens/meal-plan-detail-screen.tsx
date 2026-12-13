import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useMyRecipes } from '../../recipes';
import { MealActionSheet } from '../components/meal-action-sheet';
import { MealPickerModal } from '../components/meal-picker-modal';
import {
  useCreateMealPlan,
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
  const planTitle = customPlans[currentWeekIso]?.title || 'My meal plan';

  const [refreshing, setRefreshing] = useState(false);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  // Picker & Sheet State
  const [pickerState, setPickerState] = useState<{
    visible: boolean;
    dateIso: string;
    dateLabel: string;
    initialMealType: MealType;
    mode: 'add' | 'replace';
    targetMealPlanId?: string;
  }>({
    visible: false,
    dateIso: todayIso,
    dateLabel: '',
    initialMealType: 'DINNER',
    mode: 'add',
  });

  const [activeSheetPlan, setActiveSheetPlan] = useState<MealPlan | null>(null);
  const [isPlanMenuOpen, setIsPlanMenuOpen] = useState(false);
  const [isRenameOpen, setIsRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState(planTitle);
  const menuProgress = useSharedValue(0);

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
  const createMutation = useCreateMealPlan();
  const updateMutation = useUpdateMealPlan();
  const deleteMutation = useDeleteMealPlan();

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
    setIsPlanMenuOpen(true);
    menuProgress.value = withTiming(1, {
      duration: 240,
      easing: Easing.out(Easing.cubic),
    });
  };

  const closePlanMenu = useCallback(
    (callback?: () => void) => {
      menuProgress.value = withTiming(
        0,
        {
          duration: 200,
          easing: Easing.in(Easing.cubic),
        },
        (finished) => {
          if (finished) {
            runOnJS(setIsPlanMenuOpen)(false);
            if (callback) {
              runOnJS(callback)();
            }
          }
        }
      );
    },
    [menuProgress]
  );

  useEffect(() => {
    if (!isPlanMenuOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closePlanMenu();
      return true;
    });
    return () => sub.remove();
  }, [isPlanMenuOpen, closePlanMenu]);

  const menuBackdropStyle = useAnimatedStyle(() => ({
    opacity: menuProgress.value,
  }));

  const menuSheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - menuProgress.value) * 320 }],
  }));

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

  const handleOpenAddForDay = (dateIso: string, dateLabel: string) => {
    setPickerState({
      visible: true,
      dateIso,
      dateLabel,
      initialMealType: 'DINNER',
      mode: 'add',
    });
  };

  const handleSelectRecipe = (recipeId: string, mealType: MealType) => {
    if (pickerState.mode === 'replace' && pickerState.targetMealPlanId) {
      updateMutation.mutate(
        { id: pickerState.targetMealPlanId, data: { recipeId } },
        {
          onSuccess: () =>
            setPickerState((prev) => ({ ...prev, visible: false, targetMealPlanId: undefined })),
        }
      );
      return;
    }

    createMutation.mutate(
      {
        date: pickerState.dateIso,
        mealType,
        recipeId,
      },
      {
        onSuccess: () =>
          setPickerState((prev) => ({ ...prev, visible: false, targetMealPlanId: undefined })),
      }
    );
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

  const existingByTypeForPicker = useMemo(() => {
    const dayPlans = plansByDate.get(pickerState.dateIso) || [];
    const grouped: Partial<Record<MealType, Set<string>>> = {};
    for (const slot of MEAL_SLOTS) {
      grouped[slot.type] = new Set(
        dayPlans.filter((p) => p.mealType === slot.type).map((p) => p.recipeId)
      );
    }
    return grouped;
  }, [plansByDate, pickerState.dateIso]);

  const activeSheetTitle = activeSheetPlan
    ? activeSheetPlan.recipe?.title || recipesById.get(activeSheetPlan.recipeId)?.title
    : undefined;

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
                              onPress={() => setActiveSheetPlan(plan)}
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

      {/* Recipe Picker Modal */}
      <MealPickerModal
        visible={pickerState.visible}
        initialMealType={pickerState.initialMealType}
        dateLabel={pickerState.dateLabel}
        mode={pickerState.mode}
        existingByType={existingByTypeForPicker}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={() =>
          setPickerState((prev) => ({ ...prev, visible: false, targetMealPlanId: undefined }))
        }
        onSelectRecipe={handleSelectRecipe}
        onNavigateToCreateRecipe={onNavigateToCreateRecipe}
      />

      {/* Meal Item Action Sheet */}
      <MealActionSheet
        mealPlan={activeSheetPlan}
        recipeTitle={activeSheetTitle}
        onClose={() => setActiveSheetPlan(null)}
        onViewRecipe={onSelectRecipe}
        onChangeRecipe={(plan) => {
          const d = parseIsoDate(normalizePlanDate(plan.date));
          const label = `${MONTH_SHORT_FOR_LABEL(d)} ${d.getDate()}`;
          setPickerState({
            visible: true,
            dateIso: normalizePlanDate(plan.date),
            dateLabel: label,
            initialMealType: plan.mealType,
            mode: 'replace',
            targetMealPlanId: plan.id,
          });
        }}
        onMoveMealType={(plan, nextType) =>
          updateMutation.mutate({ id: plan.id, data: { mealType: nextType } })
        }
        onDelete={handleDeletePlan}
      />

      {/* Plan Options Action Sheet */}
      {isPlanMenuOpen && (
        <View style={StyleSheet.absoluteFill} className="z-50 justify-end">
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              menuBackdropStyle,
              { backgroundColor: 'rgba(0, 0, 0, 0.45)' },
            ]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={() => closePlanMenu()} />
          </Animated.View>

          <Animated.View
            style={[
              menuSheetStyle,
              { paddingBottom: Math.max(insets.bottom + 8, 24) },
            ]}
            className="bg-surface rounded-t-[28px] px-4 pt-2.5 border-t border-border"
          >
            <View className="w-10 h-1 rounded-full bg-border self-center mb-3 mt-0.5" />

            <View className="bg-surface-low rounded-[22px] overflow-hidden mb-2.5">
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() =>
                  closePlanMenu(() => {
                    setRenameDraft(planTitle);
                    setIsRenameOpen(true);
                  })
                }
                className="flex-row items-center justify-between px-4 py-4"
              >
                <Text style={{ fontFamily: fonts.bold }} className="text-[16px] text-text-primary">
                  Rename Meal Plan
                </Text>
                <Ionicons name="create-outline" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View className="bg-surface-low rounded-[22px] overflow-hidden">
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => closePlanMenu(handleClearWeek)}
                className="flex-row items-center justify-between px-4 py-4"
              >
                <Text style={{ fontFamily: fonts.bold }} className="text-[16px] text-error">
                  Clear Week’s Meals
                </Text>
                <Ionicons name="trash-outline" size={20} color={colors.error} />
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      )}

      {/* Rename Modal */}
      <Modal
        visible={isRenameOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsRenameOpen(false)}
      >
        <View className="flex-1 bg-black/40 items-center justify-center px-6">
          <View className="w-full bg-surface rounded-2xl border border-border p-5">
            <Text style={{ fontFamily: fonts.bold }} className="text-base text-text-primary mb-3">
              Rename Meal Plan
            </Text>
            <TextInput
              value={renameDraft}
              onChangeText={setRenameDraft}
              placeholder="My meal plan"
              placeholderTextColor={colors.textSecondary}
              maxLength={60}
              autoFocus
              style={{ fontFamily: fonts.medium }}
              className="bg-background rounded-xl border border-border px-4 h-[48px] text-sm text-text-primary mb-4"
            />
            <View className="flex-row gap-2.5">
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setIsRenameOpen(false)}
                className="flex-1 h-[48px] rounded-xl bg-surface border border-border items-center justify-center"
              >
                <Text style={{ fontFamily: fonts.semiBold }} className="text-sm text-text-primary">
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  renamePlanMeta(currentWeekIso, renameDraft);
                  setIsRenameOpen(false);
                }}
                className="flex-1 h-[48px] rounded-xl bg-primary items-center justify-center"
              >
                <Text style={{ fontFamily: fonts.bold }} className="text-sm text-on-primary">
                  Save
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

function MONTH_SHORT_FOR_LABEL(date: Date): string {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  return months[date.getMonth()] || '';
}
