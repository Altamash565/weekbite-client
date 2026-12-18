import React, { useState } from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '../../../shared/theme/tokens';

interface CollectionCollageCardProps {
  title: string;
  recipeCount: number;
  images: Array<string | null | undefined>;
  onPress: () => void;
}

const CollageTile: React.FC<{
  uri?: string | null;
  iconSize?: number;
  className?: string;
}> = ({ uri, iconSize = 26, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (uri && !failed) {
    return (
      <View className={`bg-surface-low overflow-hidden ${className}`}>
        <Image
          source={{ uri }}
          className="w-full h-full"
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      </View>
    );
  }

  return (
    <View className={`bg-border/60 items-center justify-center ${className}`}>
      <Ionicons name="image-outline" size={iconSize} color={colors.textSecondary} />
    </View>
  );
};

export const CollectionCollageCard: React.FC<CollectionCollageCardProps> = ({
  title,
  recipeCount,
  images,
  onPress,
}) => {
  const [img0, img1, img2] = images;
  const countLabel = recipeCount === 1 ? '1 recipe' : `${recipeCount} recipes`;

  return (
    <View className="mb-6">
      {/* Title & Recipe Count */}
      <View className="mb-2.5">
        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-[17px] text-text-primary tracking-tight"
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text
          style={{ fontFamily: fonts.medium }}
          className="text-[12.5px] text-text-secondary mt-0.5"
          numberOfLines={1}
        >
          {countLabel}
        </Text>
      </View>

      {/* 3-Photo Collage Container matching MealPlanCollageCard */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPress}
        className="flex-row h-[196px] gap-2"
      >
        <CollageTile
          uri={img0}
          iconSize={30}
          className="flex-1 h-full rounded-2xl border border-border/60"
        />

        <View className="flex-1 h-full gap-2">
          <CollageTile
            uri={img1}
            iconSize={22}
            className="flex-1 w-full rounded-2xl border border-border/60"
          />
          <CollageTile
            uri={img2}
            iconSize={22}
            className="flex-1 w-full rounded-2xl border border-border/60"
          />
        </View>
      </TouchableOpacity>
    </View>
  );
};
