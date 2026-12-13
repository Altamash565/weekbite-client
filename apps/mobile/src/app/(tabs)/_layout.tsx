import React from 'react';
import { Tabs } from 'expo-router/js-tabs';
import { BottomTabBar, TabKey } from '../../shared/components/bottom-tab-bar';

const ROUTE_TO_TAB: Record<string, TabKey> = {
  index: 'recipes',
  meals: 'meals',
  groceries: 'groceries',
  favourites: 'favourites',
  profile: 'profile',
};

const TAB_TO_ROUTE: Record<TabKey, string> = {
  recipes: 'index',
  meals: 'meals',
  groceries: 'groceries',
  favourites: 'favourites',
  profile: 'profile',
};

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'none',
      }}
      tabBar={({ state, navigateToTab }) => {
        const currentRoute = state.routes[state.index]?.name ?? 'index';
        const activeTab = ROUTE_TO_TAB[currentRoute] ?? 'recipes';

        return (
          <BottomTabBar
            activeTab={activeTab}
            onTabPress={(tab) => {
              const targetRoute = state.routes.find((r) => r.name === TAB_TO_ROUTE[tab]);
              if (targetRoute) {
                navigateToTab(targetRoute.key);
              }
            }}
          />
        );
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Recipes' }} />
      <Tabs.Screen name="meals" options={{ title: 'Meals' }} />
      <Tabs.Screen name="groceries" options={{ title: 'Groceries' }} />
      <Tabs.Screen name="favourites" options={{ title: 'Favourites' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
