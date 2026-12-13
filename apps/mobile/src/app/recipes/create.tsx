import React from 'react';
import { useRouter } from 'expo-router';
import { CreateRecipeScreen } from '../../features/recipes/screens/create-recipe-screen';

export default function CreateRecipeRoute() {
  const router = useRouter();

  return (
    <CreateRecipeScreen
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
