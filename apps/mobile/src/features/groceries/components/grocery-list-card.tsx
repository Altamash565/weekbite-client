import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { GroceryList } from '../types/groceries.types';
import { colors, fonts } from '../../../shared/theme/tokens';

interface GroceryListCardProps {
  list: GroceryList;
  onPress: () => void;
  onMorePress: () => void;
}

const RING_SIZE = 46;
const STROKE_WIDTH = 4;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const GroceryListCard: React.FC<GroceryListCardProps> = ({
  list,
  onPress,
  onMorePress,
}) => {
  const totalItems =
    typeof list.itemCount === 'number'
      ? list.itemCount
      : list._count?.items ?? list.items?.length ?? 0;

  const purchasedItems =
    typeof list.purchasedCount === 'number'
      ? list.purchasedCount
      : list.items?.filter((i) => i.isPurchased).length ?? 0;

  const clampedPurchased = Math.min(Math.max(purchasedItems, 0), totalItems);
  const progress = totalItems > 0 ? clampedPurchased / totalItems : 0;
  const percent = Math.round(progress * 100);
  const strokeDashoffset = CIRCUMFERENCE * (1 - progress);

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      className="flex-row items-center bg-surface rounded-2xl border border-border px-4 py-3.5 mb-2.5"
    >
      {/* Circular Progress Ring */}
      <View
        className="items-center justify-center mr-3.5"
        style={{ width: RING_SIZE, height: RING_SIZE }}
      >
        <Svg width={RING_SIZE} height={RING_SIZE}>
          {/* Track */}
          <Circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RADIUS}
            stroke="#C7E6CF"
            strokeWidth={STROKE_WIDTH}
            fill="none"
          />
          {/* Progress Arc */}
          {progress > 0 && (
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RADIUS}
              stroke={colors.primaryDark}
              strokeWidth={STROKE_WIDTH}
              fill="none"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              rotation={-90}
              origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
            />
          )}
        </Svg>
        <Text
          style={{ fontFamily: fonts.bold }}
          className="absolute text-[11.5px] text-text-primary"
          numberOfLines={1}
        >
          {percent}%
        </Text>
      </View>

      {/* Title & Fraction */}
      <View className="flex-1 pr-2">
        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-[16px] text-text-primary tracking-tight"
          numberOfLines={1}
        >
          {list.name}
        </Text>
        <Text
          style={{ fontFamily: fonts.medium }}
          className="text-[13px] text-text-secondary mt-0.5"
          numberOfLines={1}
        >
          {clampedPurchased}/{totalItems}
        </Text>
      </View>

      {/* Overflow Menu */}
      <TouchableOpacity
        activeOpacity={0.65}
        onPress={onMorePress}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityLabel={`Options for ${list.name}`}
        className="w-9 h-9 rounded-full items-center justify-center -mr-1.5"
      >
        <Ionicons name="ellipsis-vertical" size={19} color={colors.textPrimary} />
      </TouchableOpacity>
    </TouchableOpacity>
  );
};
