import React, { useState } from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts } from '../../../shared/theme/tokens';

interface MealPlanCollageCardProps {
  title: string;
  subtitle?: string;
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

export const MealPlanCollageCard: React.FC<MealPlanCollageCardProps> = ({
  title,
  subtitle,
  images,
  onPress,
}) => {
  const [img0, img1, img2] = images;

  return (
    <View className="mb-6">
      {/* Plan Title Row */}
      <View className="flex-row items-baseline justify-between mb-2.5">
        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-[17px] text-text-primary tracking-tight flex-1 pr-2"
          numberOfLines={1}
        >
          {title}
        </Text>
        {Boolean(subtitle) && (
          <Text
            style={{ fontFamily: fonts.medium }}
            className="text-xs text-text-secondary"
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        )}
      </View>

      {/* 3-Photo Collage Container matching reference layout */}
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
