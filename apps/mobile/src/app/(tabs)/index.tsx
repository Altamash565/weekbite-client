import React from 'react';
import { useRouter } from 'expo-router';
import { RecipesScreen } from '../../features/recipes/screens/recipes-screen';

export default function RecipesTabRoute() {
  const router = useRouter();

  return (
    <RecipesScreen
      onNavigateToCreate={() => router.push('/recipes/create')}
      onSelectRecipe={(id) => router.push(`/recipes/${id}`)}
    />
  );
}
