import React from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MealPlan, MealPlanRecipeSummary } from '../types/meals.types';
import { colors, fonts } from '../../../shared/theme/tokens';

interface MealPlanCardProps {
  mealPlan: MealPlan;
  fallbackRecipe?: MealPlanRecipeSummary;
  onPress: () => void;
  onPressMenu: () => void;
}

export const MealPlanCard: React.FC<MealPlanCardProps> = ({
  mealPlan,
  fallbackRecipe,
  onPress,
  onPressMenu,
}) => {
  const [imageError, setImageError] = React.useState(false);
  const recipe = mealPlan.recipe || fallbackRecipe;
  const totalTime = recipe ? (recipe.prepTime || 0) + (recipe.cookTime || 0) : 0;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      className="bg-background rounded-xl border border-border p-3 mb-2.5 flex-row items-center"
    >
      {/* Thumbnail */}
      <View className="w-14 h-14 rounded-xl overflow-hidden bg-surface-low border border-border/70 mr-3 items-center justify-center">
        {recipe?.image && !imageError ? (
          <Image
            source={{ uri: recipe.image }}
            className="w-full h-full"
            resizeMode="cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <Ionicons name="restaurant-outline" size={20} color={colors.textSecondary} />
        )}
      </View>

      {/* Details */}
      <View className="flex-1 pr-2">
        <View className="flex-row items-center mb-1">
          {Boolean(recipe?.category) && (
            <View className="bg-primary-tint px-2 py-0.5 rounded mr-2">
              <Text className="font-semibold text-[9px] text-primary-dark uppercase tracking-wider">
                {recipe!.category}
              </Text>
            </View>
          )}
          {totalTime > 0 && (
            <Text className="font-medium text-xs text-text-secondary">
              {totalTime} mins
            </Text>
          )}
        </View>

        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-sm text-text-primary mb-0.5"
          numberOfLines={1}
        >
          {recipe?.title || 'Planned Recipe'}
        </Text>

        {recipe ? (
          <Text className="font-regular text-[11px] text-text-secondary" numberOfLines={1}>
            {recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}
          </Text>
        ) : (
          <Text className="font-regular text-[11px] text-text-secondary" numberOfLines={1}>
            Tap to view recipe
          </Text>
        )}
      </View>

      {/* More Actions Button */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onPressMenu}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityLabel="Meal actions"
        className="w-9 h-9 rounded-xl bg-surface border border-border items-center justify-center"
      >
        <Ionicons name="ellipsis-horizontal" size={17} color={colors.textPrimary} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
};
