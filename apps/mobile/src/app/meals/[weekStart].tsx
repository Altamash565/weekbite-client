import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MealPlanDetailScreen } from '../../features/meals';

export default function MealPlanDetailRoute() {
  const router = useRouter();
  const { weekStart } = useLocalSearchParams<{ weekStart: string }>();
  const weekStartIso = Array.isArray(weekStart) ? weekStart[0] : (weekStart ?? '');

  return (
    <MealPlanDetailScreen
      initialWeekStartIso={weekStartIso}
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)/meals');
        }
      }}
      onSelectRecipe={(id) => router.push(`/recipes/${id}`)}
      onNavigateToCreateRecipe={() => router.push('/recipes/create')}
    />
  );
}
