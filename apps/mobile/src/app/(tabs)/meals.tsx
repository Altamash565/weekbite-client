import React from 'react';
import { useRouter } from 'expo-router';
import { MealsScreen } from '../../features/meals';

export default function MealsTabRoute() {
  const router = useRouter();

  return (
    <MealsScreen
      onOpenMealPlan={(weekStartIso) => router.push(`/meals/${weekStartIso}`)}
    />
  );
}
