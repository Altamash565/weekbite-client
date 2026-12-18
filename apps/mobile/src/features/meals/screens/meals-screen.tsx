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
import { useMyRecipes } from '../../recipes';
import { MealPlanCollageCard } from '../components/meal-plan-collage-card';
import { useMealPlans } from '../hooks/useMeals';
import { useMealsStore } from '../store/meals.store';
import {
  addDays,
  formatIsoDate,
  formatWeekRangeLabel,
  getSundayOfWeek,
  normalizePlanDate,
  parseIsoDate,
} from '../utils/date.utils';
import { colors, fonts } from '../../../shared/theme/tokens';

interface MealsScreenProps {
  onOpenMealPlan?: (weekStartIso: string) => void;
}

export const MealsScreen: React.FC<MealsScreenProps> = ({ onOpenMealPlan }) => {
  const insets = useSafeAreaInsets();
  const today = useMemo(() => new Date(), []);
  const currentSunday = useMemo(() => getSundayOfWeek(today), [today]);
  const currentWeekIso = useMemo(() => formatIsoDate(currentSunday), [currentSunday]);

  // 5-week valid range: 1 week prior Sunday -> 3 weeks ahead Saturday
  const rangeStartIso = useMemo(
    () => formatIsoDate(addDays(currentSunday, -7)),
    [currentSunday]
  );
  const rangeEndIso = useMemo(
    () => formatIsoDate(addDays(currentSunday, 27)),
    [currentSunday]
  );

  const [refreshing, setRefreshing] = useState(false);

  const sortOrder = useMealsStore((s) => s.sortOrder);
  const toggleSortOrder = useMealsStore((s) => s.toggleSortOrder);
  const customPlans = useMealsStore((s) => s.customPlans);
  const upsertPlanMeta = useMealsStore((s) => s.upsertPlanMeta);
  const openPlanModal = useMealsStore((s) => s.openPlanModal);

  const {
    data: mealPlans = [],
    isLoading,
    refetch,
    error,
  } = useMealPlans({
    startDate: rangeStartIso,
    endDate: rangeEndIso,
  });

  const { data: myRecipes = [], refetch: refetchRecipes } = useMyRecipes();

  const recipeImageById = useMemo(() => {
    const map = new Map<string, string | null | undefined>();
    for (const r of myRecipes) {
      map.set(r.id, r.image);
    }
    return map;
  }, [myRecipes]);

  const weeklyPlanCards = useMemo(() => {
    const grouped = new Map<
      string,
      {
        weekStartIso: string;
        sunday: Date;
        mealCount: number;
        images: Array<string | null | undefined>;
      }
    >();

    const ensureWeek = (weekIso: string) => {
      let entry = grouped.get(weekIso);
      if (!entry) {
        entry = {
          weekStartIso: weekIso,
          sunday: parseIsoDate(weekIso),
          mealCount: 0,
          images: [],
        };
        grouped.set(weekIso, entry);
      }
      return entry;
    };

    // Always include current week ("My meal plan") and any user-created weeks
    ensureWeek(currentWeekIso);
    for (const weekIso of Object.keys(customPlans)) {
      ensureWeek(weekIso);
    }

    // Group backend MealPlan entries into their Sunday->Saturday week
    for (const plan of mealPlans) {
      const dateIso = normalizePlanDate(plan.date);
      if (!dateIso) continue;
      const planSundayIso = formatIsoDate(getSundayOfWeek(parseIsoDate(dateIso)));
      const entry = ensureWeek(planSundayIso);
      entry.mealCount += 1;

      const img = plan.recipe?.image ?? recipeImageById.get(plan.recipeId);
      if (img && entry.images.length < 3 && !entry.images.includes(img)) {
        entry.images.push(img);
      }
    }

    const cards = Array.from(grouped.values()).map((entry) => {
      const custom = customPlans[entry.weekStartIso];
      const title =
        custom?.title ||
        (entry.weekStartIso === currentWeekIso ? 'My meal plan' : 'Weekly meal plan');
      const rangeText = formatWeekRangeLabel(entry.sunday);
      const subtitle =
        entry.mealCount > 0
          ? `${rangeText} • ${entry.mealCount} ${entry.mealCount === 1 ? 'meal' : 'meals'}`
          : rangeText;

      return {
        weekStartIso: entry.weekStartIso,
        title,
        subtitle,
        images: entry.images,
      };
    });

    cards.sort((a, b) =>
      sortOrder === 'newest'
        ? b.weekStartIso.localeCompare(a.weekStartIso)
        : a.weekStartIso.localeCompare(b.weekStartIso)
    );

    return cards;
  }, [mealPlans, customPlans, currentWeekIso, recipeImageById, sortOrder]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetch(), refetchRecipes()]);
    setRefreshing(false);
  };

  const handleCreatePlan = (title: string) => {
    let targetWeekIso = currentWeekIso;
    let offset = 0;
    while (customPlans[targetWeekIso] && offset < 52) {
      offset += 1;
      targetWeekIso = formatIsoDate(addDays(currentSunday, offset * 7));
    }

    upsertPlanMeta(targetWeekIso, title);
    onOpenMealPlan?.(targetWeekIso);
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <StatusBar style="dark" />

      {/* Top Header matching RecipesScreen */}
      <View className="px-5 pt-3 pb-2.5 border-b border-border/60 bg-surface">
        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-2xl text-text-primary tracking-tight"
        >
          Meal Plans
        </Text>
      </View>

      {/* Sort Filter Row */}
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

      {/* Meal Plans Collage Feed */}
      {isLoading && !refreshing ? (
        <View className="flex-1 items-center justify-center pb-16">
          <ActivityIndicator size="large" color={colors.primaryDark} />
          <Text
            style={{ fontFamily: fonts.medium }}
            className="text-xs text-text-secondary mt-3"
          >
            Loading your meal plans...
          </Text>
        </View>
      ) : (
        <ScrollView
          className="flex-1 px-5 pt-2"
          contentContainerStyle={{ paddingBottom: 88 }}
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
                Failed to load meal plans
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
            weeklyPlanCards.map((card) => (
              <MealPlanCollageCard
                key={card.weekStartIso}
                title={card.title}
                subtitle={card.subtitle}
                images={card.images}
                onPress={() => onOpenMealPlan?.(card.weekStartIso)}
              />
            ))
          )}
        </ScrollView>
      )}

      {/* Floating Action Button (+) matching RecipesScreen */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() =>
          openPlanModal({
            mode: 'create',
            initialTitle: '',
            onSubmit: handleCreatePlan,
          })
        }
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        accessibilityLabel="Create meal plan"
        className="absolute right-5 bottom-4 w-14 h-14 rounded-[12px] bg-primary items-center justify-center"
      >
        <Ionicons name="add" size={28} color={colors.onPrimary || '#0F2A0F'} />
      </TouchableOpacity>
    </View>
  );
};
