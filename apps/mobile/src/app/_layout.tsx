import 'react-native-gesture-handler';
import '../../global.css';
import React, { useRef } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { colors } from '../shared/theme/tokens';
import { ToastContainer } from '../shared/components/toast-container';
import { BlurredActionSheetHost } from '../shared/components/blurred-action-sheet';
import { BlurTargetProvider } from '../shared/services/blur-target';
import { useCurrentUser } from '../features/auth';
import { CreateMealPlanModal, MealPickerModal, MealTypeOptionsSheet } from '../features/meals';
import { AddGroceryItemsModal, CreateGroceryListModal } from '../features/groceries';
import {
  CollectionRecipePickerModal,
  CreateCollectionModal,
  SaveToCollectionModal,
} from '../features/recipes';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: 1000 * 60 * 5,
    },
  },
});

function RootNavigator() {
  const { data: user, isLoading: isUserLoading } = useCurrentUser();
  const isAuthenticated = Boolean(user);

  return (
    <View className="flex-1 bg-background">
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Protected guard={isAuthenticated}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="recipes/create" />
          <Stack.Screen name="recipes/[id]" />
          <Stack.Screen name="meals/[weekStart]" />
        </Stack.Protected>

        <Stack.Protected guard={!isAuthenticated}>
          <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
        </Stack.Protected>
      </Stack>

      {isUserLoading && (
        <View
          style={[StyleSheet.absoluteFill, { zIndex: 100 }]}
          className="bg-background items-center justify-center"
        >
          <ActivityIndicator size="large" color={colors.primaryDark} />
        </View>
      )}
    </View>
  );
}

export function RootLayout() {
  const blurTargetRef = useRef<React.ComponentRef<typeof View>>(null);
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View className="flex-1 bg-background items-center justify-center">
        <ActivityIndicator size="large" color={colors.primaryDark} />
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <BlurTargetProvider value={blurTargetRef}>
            <View className="flex-1 bg-background">
              <BlurTargetView ref={blurTargetRef} style={{ flex: 1 }}>
                <RootNavigator />
              </BlurTargetView>
              <CreateMealPlanModal />
              <CreateGroceryListModal />
              <CreateCollectionModal />
              <SaveToCollectionModal />
              <AddGroceryItemsModal />
              <CollectionRecipePickerModal />
              <MealTypeOptionsSheet />
              <BlurredActionSheetHost />
              <MealPickerModal />
              <ToastContainer />
            </View>
          </BlurTargetProvider>
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}

export default RootLayout;
