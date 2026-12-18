import React, { useState } from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Recipe } from '../types/recipes.types';
import { colors, fonts } from '../../../shared/theme/tokens';

interface RecipeCardProps {
  recipe: Recipe;
  layout?: 'grid' | 'list';
  cardWidth?: number;
  onPress: () => void;
  onLongPress?: () => void;
}

function formatDuration(totalMinutes: number): string {
  if (totalMinutes >= 60) {
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  return `${totalMinutes}m`;
}

export const RecipeCard: React.FC<RecipeCardProps> = ({
  recipe,
  layout = 'grid',
  cardWidth,
  onPress,
  onLongPress,
}) => {
  const [imageError, setImageError] = useState(false);
  const totalTime = (recipe.prepTime || 0) + (recipe.cookTime || 0);

  if (layout === 'grid') {
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPress}
        onLongPress={onLongPress}
        style={cardWidth ? { width: cardWidth } : undefined}
        className="mb-4"
      >
        <View
          style={cardWidth ? { width: cardWidth, height: cardWidth } : undefined}
          className="aspect-square rounded-2xl overflow-hidden bg-[#F3F5F0] border border-border/50 relative"
        >
          {recipe.image && !imageError ? (
            <Image
              source={{ uri: recipe.image }}
              className="w-full h-full"
              resizeMode="cover"
              onError={() => setImageError(true)}
            />
          ) : (
            <View className="w-full h-full items-center justify-center">
              <View className="w-12 h-12 rounded-full bg-surface/85 border border-border/40 items-center justify-center">
                <Ionicons name="restaurant-outline" size={22} color={colors.textSecondary} />
              </View>
            </View>
          )}

          {totalTime > 0 && (
            <View className="absolute bottom-2.5 right-2.5 bg-surface/95 border border-border/40 rounded-full px-2.5 py-1 flex-row items-center">
              <Ionicons name="time-outline" size={11} color={colors.textPrimary} />
              <Text
                style={{ fontFamily: fonts.semiBold }}
                className="text-[11px] text-text-primary ml-1"
              >
                {formatDuration(totalTime)}
              </Text>
            </View>
          )}
        </View>

        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-[14.5px] text-text-primary mt-2 leading-5 px-0.5"
          numberOfLines={2}
        >
          {recipe.title}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={onPress}
      onLongPress={onLongPress}
      className="flex-row items-center py-3 border-b border-border/40"
    >
      <View className="w-16 h-16 rounded-xl overflow-hidden bg-[#F3F5F0] border border-border/50 mr-3.5 items-center justify-center">
        {recipe.image && !imageError ? (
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

      <View className="flex-1 pr-2">
        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-[15px] text-text-primary leading-5"
          numberOfLines={2}
        >
          {recipe.title}
        </Text>

        {totalTime > 0 && (
          <View className="flex-row items-center mt-1">
            <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
            <Text
              style={{ fontFamily: fonts.medium }}
              className="text-xs text-text-secondary ml-1"
            >
              {formatDuration(totalTime)}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};
