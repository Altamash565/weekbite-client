import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useBlurTargetRef } from '../../../shared/services/blur-target';
import { colors, fonts } from '../../../shared/theme/tokens';
import { MealTypeSelection, useMealsStore } from '../store/meals.store';

interface MealOptionItem {
  value: MealTypeSelection;
  label: string;
  renderIcon: () => React.ReactNode;
}

const BreakfastIcon = () => (
  <Svg
    width={22}
    height={22}
    viewBox="0 0 24 24"
    fill="none"
    stroke={colors.textPrimary}
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M18.2 13.7c-.2 3.4-3.1 6-6.5 5.9-3.1-.1-5.8-2.3-6.4-5.3-.5-2.1.2-4.2 1.6-5.7 1.3-1.5 1.5-4.1 3.5-5.3 2.3-1.4 5.4-.7 7 1.5 1.2 1.7.9 3.6.7 5.3-.1 1.1.2 2.4.1 3.6Z" />
    <Circle cx="12.2" cy="12.2" r="2.7" />
  </Svg>
);

const LunchIcon = () => (
  <Svg
    width={22}
    height={22}
    viewBox="0 0 24 24"
    fill="none"
    stroke={colors.textPrimary}
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M3.5 12h17c0 4.5-3.8 7.8-8.5 7.8S3.5 16.5 3.5 12Z" />
    <Path d="M8.5 20.5h7" />
    <Path d="M6.2 12c0-2.4 1.8-4.2 4-4.2.9 0 1.8.4 2.4 1 .7-1.2 2-2 3.5-2 2.1 0 3.8 1.7 3.8 3.8 0 .5-.1 1-.3 1.4" />
    <Path d="M10.8 8.2 12.2 12" />
  </Svg>
);

const DinnerIcon = () => (
  <Svg
    width={22}
    height={22}
    viewBox="0 0 24 24"
    fill="none"
    stroke={colors.textPrimary}
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M11.7 12.4c-1.1-2-.5-4.6 1.3-6.4 2.2-2.2 5.3-2.4 6.8-.8 1.6 1.5 1.4 4.6-.8 6.8-1.8 1.8-4.4 2.4-6.4 1.3l-3.2 3.2c.5.8.3 1.8-.4 2.5-.8.8-2 .7-2.7 0-.3-.3-.5-.7-.5-1.1-.4 0-.8-.2-1.1-.5-.7-.7-.8-1.9 0-2.7.7-.7 1.7-.9 2.5-.4l3.2-3.2Z" />
  </Svg>
);

const SnackIcon = () => (
  <Svg
    width={22}
    height={22}
    viewBox="0 0 24 24"
    fill="none"
    stroke={colors.textPrimary}
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M12 3C7.03 3 3 7.03 3 12s4.03 9 9 9 9-4.03 9-9c-1.65 0-3-1.35-3-3-1.65 0-3-1.35-3-3 0-1.65-1.35-3-3-3Z" />
    <Circle cx="8.5" cy="9.5" r="0.85" fill={colors.textPrimary} />
    <Circle cx="8.5" cy="15" r="0.85" fill={colors.textPrimary} />
    <Circle cx="13.8" cy="15.2" r="0.85" fill={colors.textPrimary} />
    <Circle cx="11.5" cy="11.8" r="0.7" fill={colors.textPrimary} />
  </Svg>
);

const AnyMealIcon = () => (
  <Svg
    width={22}
    height={22}
    viewBox="0 0 24 24"
    fill="none"
    stroke={colors.textPrimary}
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <Path d="M5.5 3v5.5c0 1.66 1.34 3 3 3s3-1.34 3-3V3" />
    <Path d="M8.5 3v18" />
    <Path d="M17.5 21V3c-2.2 1.8-3 4.8-3 8.5V14h3" />
  </Svg>
);

const MEAL_OPTIONS: MealOptionItem[] = [
  { value: 'BREAKFAST', label: 'Breakfast', renderIcon: () => <BreakfastIcon /> },
  { value: 'LUNCH', label: 'Lunch', renderIcon: () => <LunchIcon /> },
  { value: 'DINNER', label: 'Dinner', renderIcon: () => <DinnerIcon /> },
  { value: 'SNACK', label: 'Snack', renderIcon: () => <SnackIcon /> },
  { value: 'ANY', label: 'Any', renderIcon: () => <AnyMealIcon /> },
];

/**
 * Sleek blurred bottom sheet for choosing a meal type when adding to a day.
 * Rendered at the root window level alongside BlurTargetView so expo-blur
 * renders cleanly without Android Dialog-window flicker.
 */
export const MealTypeOptionsSheet: React.FC = () => {
  const insets = useSafeAreaInsets();
  const blurTargetRef = useBlurTargetRef();
  const mealTypeSheet = useMealsStore((s) => s.mealTypeSheet);
  const closeMealTypeSheet = useMealsStore((s) => s.closeMealTypeSheet);

  const [isMounted, setIsMounted] = useState(false);
  const progress = useSharedValue(0);
  const isClosingRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (mealTypeSheet.visible) {
      isClosingRef.current = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      cancelAnimation(progress);
      progress.value = 0;
      setIsMounted(true);

      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (!isClosingRef.current) {
          progress.value = withTiming(1, {
            duration: 250,
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          });
        }
      });
    }

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [mealTypeSheet.visible, progress]);

  const finishClose = useCallback(
    (afterClose?: () => void) => {
      isClosingRef.current = false;
      setIsMounted(false);
      closeMealTypeSheet();
      afterClose?.();
    },
    [closeMealTypeSheet]
  );

  const handleClose = useCallback(
    (afterClose?: () => void) => {
      if (!isMounted || isClosingRef.current) return;
      isClosingRef.current = true;

      progress.value = withTiming(
        0,
        {
          duration: 180,
          easing: Easing.bezier(0.32, 0, 0.67, 0),
        },
        (finished) => {
          if (finished) {
            runOnJS(finishClose)(afterClose);
          }
        }
      );
    },
    [finishClose, isMounted, progress]
  );

  useEffect(() => {
    if (!isMounted) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });
    return () => sub.remove();
  }, [isMounted, handleClose]);

  const handleSelectOption = (selection: MealTypeSelection) => {
    const onSelect = mealTypeSheet.onSelect;
    onSelect?.(selection);
    handleClose();
  };

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 380 }],
  }));

  if (!isMounted) return null;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 75 }]} className="justify-end">
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
        <BlurView
          blurTarget={blurTargetRef}
          blurMethod="dimezisBlurView"
          intensity={24}
          tint="light"
          style={StyleSheet.absoluteFill}
        />
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15, 23, 42, 0.06)' }]}
          onPress={() => handleClose()}
        />
      </Animated.View>

      <Animated.View
        style={[
          sheetStyle,
          { paddingBottom: Math.max(insets.bottom + 14, 24) },
        ]}
        className="bg-surface rounded-t-[28px] px-6 pt-3"
      >
        <View className="w-10 h-1 rounded-full bg-border self-center mb-5" />

        <Text
          style={{ fontFamily: fonts.bold }}
          className="text-[17px] text-text-primary text-center mb-4"
        >
          Meal type options
        </Text>

        <View className="gap-1">
          {MEAL_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              activeOpacity={0.65}
              onPress={() => handleSelectOption(option.value)}
              hitSlop={{ top: 4, bottom: 4, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              className="flex-row items-center h-[52px] px-1 rounded-xl"
            >
              <View className="w-8 items-center justify-center mr-3">
                {option.renderIcon()}
              </View>
              <Text
                style={{ fontFamily: fonts.semiBold }}
                className="text-[16px] text-text-primary"
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </Animated.View>
    </View>
  );
};
