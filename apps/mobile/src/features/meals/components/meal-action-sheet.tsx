import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { MEAL_SLOTS, MealPlan, MealType } from '../types/meals.types';
import { colors, fonts } from '../../../shared/theme/tokens';

interface MealActionSheetProps {
  mealPlan: MealPlan | null;
  recipeTitle?: string;
  onClose: () => void;
  onViewRecipe: (recipeId: string) => void;
  onChangeRecipe: (mealPlan: MealPlan) => void;
  onMoveMealType: (mealPlan: MealPlan, nextType: MealType) => void;
  onDelete: (mealPlan: MealPlan) => void;
}

export const MealActionSheet: React.FC<MealActionSheetProps> = ({
  mealPlan,
  recipeTitle,
  onClose,
  onViewRecipe,
  onChangeRecipe,
  onMoveMealType,
  onDelete,
}) => {
  const insets = useSafeAreaInsets();
  const [renderedPlan, setRenderedPlan] = useState<MealPlan | null>(null);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (mealPlan) {
      setRenderedPlan(mealPlan);
      progress.value = withTiming(1, {
        duration: 240,
        easing: Easing.out(Easing.cubic),
      });
    }
  }, [mealPlan, progress]);

  const closeSheet = useCallback(
    (callback?: () => void) => {
      progress.value = withTiming(
        0,
        {
          duration: 200,
          easing: Easing.in(Easing.cubic),
        },
        (finished) => {
          if (finished) {
            runOnJS(setRenderedPlan)(null);
            runOnJS(onClose)();
            if (callback) {
              runOnJS(callback)();
            }
          }
        }
      );
    },
    [onClose, progress]
  );

  useEffect(() => {
    if (!renderedPlan) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeSheet();
      return true;
    });
    return () => sub.remove();
  }, [renderedPlan, closeSheet]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 420 }],
  }));

  if (!renderedPlan) return null;

  return (
    <View style={StyleSheet.absoluteFill} className="z-50 justify-end">
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          backdropStyle,
          { backgroundColor: 'rgba(0, 0, 0, 0.45)' },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={() => closeSheet()} />
      </Animated.View>

      <Animated.View
        style={[
          sheetStyle,
          { paddingBottom: Math.max(insets.bottom + 8, 24) },
        ]}
        className="bg-surface rounded-t-[28px] px-4 pt-2.5 border-t border-border"
      >
        <View className="w-10 h-1 rounded-full bg-border self-center mb-3 mt-0.5" />

        {Boolean(recipeTitle) && (
          <Text
            style={{ fontFamily: fonts.bold }}
            className="text-sm text-text-secondary text-center px-4 mb-3"
            numberOfLines={1}
          >
            {recipeTitle}
          </Text>
        )}

        {/* Primary Actions Group */}
        <View className="bg-surface-low rounded-[22px] overflow-hidden mb-2.5">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => closeSheet(() => onViewRecipe(renderedPlan.recipeId))}
            className="flex-row items-center justify-between px-4 py-4"
          >
            <Text style={{ fontFamily: fonts.bold }} className="text-[16px] text-text-primary">
              View Recipe
            </Text>
            <Ionicons name="book-outline" size={20} color={colors.textPrimary} />
          </TouchableOpacity>

          <View className="h-[1px] bg-border mx-4" />

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => closeSheet(() => onChangeRecipe(renderedPlan))}
            className="flex-row items-center justify-between px-4 py-4"
          >
            <Text style={{ fontFamily: fonts.bold }} className="text-[16px] text-text-primary">
              Change Recipe
            </Text>
            <Ionicons name="swap-horizontal-outline" size={20} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>

        {/* Move Meal Type Group */}
        <View className="bg-surface-low rounded-[22px] p-4 mb-2.5">
          <Text
            style={{ fontFamily: fonts.semiBold }}
            className="text-xs text-text-secondary uppercase tracking-wider mb-2.5"
          >
            Move to Meal Slot
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {MEAL_SLOTS.map((slot) => {
              const isCurrent = renderedPlan.mealType === slot.type;
              return (
                <TouchableOpacity
                  key={slot.type}
                  activeOpacity={0.75}
                  disabled={isCurrent}
                  onPress={() => closeSheet(() => onMoveMealType(renderedPlan, slot.type))}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  className={`px-3.5 py-2 rounded-full border ${
                    isCurrent
                      ? 'bg-primary border-primary'
                      : 'bg-surface border-border'
                  }`}
                >
                  <Text
                    style={{ fontFamily: fonts.semiBold }}
                    className={`text-xs ${
                      isCurrent ? 'text-on-primary' : 'text-text-primary'
                    }`}
                  >
                    {slot.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Destructive Action Group */}
        <View className="bg-surface-low rounded-[22px] overflow-hidden">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => closeSheet(() => onDelete(renderedPlan))}
            className="flex-row items-center justify-between px-4 py-4"
          >
            <Text style={{ fontFamily: fonts.bold }} className="text-[16px] text-error">
              Remove from Day
            </Text>
            <Ionicons name="trash-outline" size={20} color={colors.error} />
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
};
