import React from 'react';
import { useRouter } from 'expo-router';
import { FavouritesScreen } from '../../features/recipes/screens/favourites-screen';

export default function FavouritesTabRoute() {
  const router = useRouter();
  return <FavouritesScreen onSelectRecipe={(id) => router.push(`/recipes/${id}`)} />;
}
