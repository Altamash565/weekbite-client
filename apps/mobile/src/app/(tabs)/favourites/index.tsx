import React from 'react';
import { useRouter } from 'expo-router';
import { FavouritesScreen } from '../../../features/recipes';

export default function FavouritesIndexRoute() {
  const router = useRouter();

  return (
    <FavouritesScreen
      onOpenCollection={(collectionId) =>
        router.push(`/(tabs)/favourites/${collectionId}`)
      }
    />
  );
}
