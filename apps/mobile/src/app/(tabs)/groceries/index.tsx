import React from 'react';
import { useRouter } from 'expo-router';
import { GroceryListScreen } from '../../../features/groceries';

export default function GroceriesIndexRoute() {
  const router = useRouter();

  return (
    <GroceryListScreen
      onOpenList={(listId) => router.push(`/(tabs)/groceries/${listId}`)}
    />
  );
}
