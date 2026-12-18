import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { GroceryListDetailScreen } from '../../../features/groceries';

export default function GroceryListDetailRoute() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const listId = Array.isArray(id) ? id[0] : (id ?? '');

  return (
    <GroceryListDetailScreen
      listId={listId}
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(tabs)/groceries');
        }
      }}
    />
  );
}
