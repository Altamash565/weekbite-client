import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { RecipeDetailScreen } from '../../features/recipes/screens/recipe-detail-screen';

export default function RecipeDetailRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipeId = Array.isArray(id) ? id[0] : (id ?? '');

  return (
    <RecipeDetailScreen
      recipeId={recipeId}
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)');
        }
      }}
    />
  );
}
