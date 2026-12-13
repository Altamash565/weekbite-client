import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { colors, fonts } from '../../../shared/theme/tokens';
import { addDays, formatIsoDate, formatWeekRangeLabel, getSundayOfWeek } from '../utils/date.utils';

interface CreateMealPlanModalProps {
  visible: boolean;
  onClose: () => void;
  onCreate: (weekStartIso: string, title: string) => void;
}

export const CreateMealPlanModal: React.FC<CreateMealPlanModalProps> = ({
  visible,
  onClose,
  onCreate,
}) => {
  const insets = useSafeAreaInsets();
  const [isMounted, setIsMounted] = useState(false);
  const [title, setTitle] = useState('My meal plan');
  const [selectedWeekOffset, setSelectedWeekOffset] = useState(0);
  const [isFocused, setIsFocused] = useState(false);

  const progress = useSharedValue(0);
  const isClosingRef = useRef(false);

  const weekOptions = useMemo(() => {
    const baseSunday = getSundayOfWeek(new Date());
    return [0, 1, 2, 3].map((offset) => {
      const sunday = addDays(baseSunday, offset * 7);
      return {
        offset,
        iso: formatIsoDate(sunday),
        label:
          offset === 0
            ? 'This week'
            : offset === 1
            ? 'Next week'
            : `+${offset} weeks`,
        range: formatWeekRangeLabel(sunday),
      };
    });
  }, []);

  useEffect(() => {
    if (visible) {
      isClosingRef.current = false;
      cancelAnimation(progress);
      progress.value = 0;
      setTitle('My meal plan');
      setSelectedWeekOffset(0);
      setIsMounted(true);
      requestAnimationFrame(() => {
        if (!isClosingRef.current) {
          progress.value = withTiming(1, {
            duration: 240,
            easing: Easing.out(Easing.cubic),
          });
        }
      });
    }
  }, [visible, progress]);

  const finishClose = useCallback(
    (afterClose?: () => void) => {
      isClosingRef.current = false;
      setIsMounted(false);
      onClose();
      afterClose?.();
    },
    [onClose]
  );

  const handleClose = useCallback(
    (afterClose?: () => void) => {
      if (!isMounted || isClosingRef.current) return;
      isClosingRef.current = true;
      Keyboard.dismiss();

      progress.value = withTiming(
        0,
        {
          duration: 190,
          easing: Easing.in(Easing.cubic),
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

  const handleSubmit = () => {
    const chosen = weekOptions[selectedWeekOffset] || weekOptions[0];
    const finalTitle = title.trim() || 'My meal plan';
    handleClose(() => {
      onCreate(chosen.iso, finalTitle);
    });
  };

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 340 }],
  }));

  const selectedOption = weekOptions[selectedWeekOffset] || weekOptions[0];

  if (!isMounted) return null;

  return (
    <Modal
      visible={isMounted}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={() => handleClose()}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1 justify-end"
      >
        {/* Dimmed Backdrop */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            backdropStyle,
            { backgroundColor: 'rgba(0, 0, 0, 0.4)' },
          ]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => handleClose()} />
        </Animated.View>

        {/* Compact Bottom Sheet */}
        <Animated.View
          style={[
            sheetStyle,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
          className="bg-surface rounded-t-[28px] px-5 pt-3 border-t border-border"
        >
          {/* Drag Pill */}
          <View className="w-10 h-1 rounded-full bg-border self-center mb-4" />

          {/* Header */}
          <View className="flex-row items-center justify-between mb-5">
            <Text
              style={{ fontFamily: fonts.bold }}
              className="text-[19px] text-text-primary tracking-tight"
            >
              New meal plan
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleClose()}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Close"
              className="w-9 h-9 rounded-full bg-surface-low items-center justify-center"
            >
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Plan Name Input */}
          <View className="mb-5">
            <Text
              style={{ fontFamily: fonts.semiBold }}
              className="text-xs text-text-secondary uppercase tracking-wider mb-2"
            >
              Plan name
            </Text>
            <View
              className={`flex-row items-center bg-background h-[50px] rounded-xl border px-3.5 ${
                isFocused ? 'border-primary-dark' : 'border-border'
              }`}
            >
              <TextInput
                value={title}
                onChangeText={setTitle}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                placeholder="e.g. My meal plan"
                placeholderTextColor={colors.textSecondary}
                maxLength={60}
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
                style={{ fontFamily: fonts.medium }}
                className="flex-1 h-full text-[15px] text-text-primary"
              />
              {Boolean(title) && (
                <TouchableOpacity
                  onPress={() => setTitle('')}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close-circle" size={17} color={colors.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Compact Week Pills */}
          <View className="mb-6">
            <View className="flex-row items-center justify-between mb-2.5">
              <Text
                style={{ fontFamily: fonts.semiBold }}
                className="text-xs text-text-secondary uppercase tracking-wider"
              >
                Week
              </Text>
              <Text
                style={{ fontFamily: fonts.semiBold }}
                className="text-xs text-primary-dark"
              >
                {selectedOption.range}
              </Text>
            </View>

            <View className="flex-row gap-2">
              {weekOptions.map((opt) => {
                const isSelected = selectedWeekOffset === opt.offset;
                return (
                  <TouchableOpacity
                    key={opt.iso}
                    activeOpacity={0.75}
                    onPress={() => setSelectedWeekOffset(opt.offset)}
                    hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
                    className={`flex-1 h-[42px] rounded-xl border items-center justify-center px-1.5 ${
                      isSelected
                        ? 'bg-primary-tint border-primary-dark/40'
                        : 'bg-surface-low border-transparent'
                    }`}
                  >
                    <Text
                      style={{ fontFamily: isSelected ? fonts.bold : fonts.medium }}
                      className={`text-xs ${
                        isSelected ? 'text-primary-dark' : 'text-text-secondary'
                      }`}
                      numberOfLines={1}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Primary CTA */}
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleSubmit}
            className="h-[52px] rounded-xl bg-primary items-center justify-center"
          >
            <Text style={{ fontFamily: fonts.bold }} className="text-[15px] text-on-primary">
              Create meal plan
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
