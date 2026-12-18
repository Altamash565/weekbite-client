import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CollectionDetailScreen } from '../../../features/recipes';

export default function CollectionDetailRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const collectionId = Array.isArray(id) ? id[0] : (id ?? '');

  return (
    <CollectionDetailScreen
      collectionId={collectionId}
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)/favourites');
        }
      }}
      onSelectRecipe={(recipeId) => router.push(`/recipes/${recipeId}`)}
    />
  );
}
