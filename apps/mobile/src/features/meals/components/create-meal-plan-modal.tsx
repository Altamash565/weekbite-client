import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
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
import { useMealsStore } from '../store/meals.store';

export const CreateMealPlanModal: React.FC = () => {
  const blurTargetRef = useBlurTargetRef();
  const modal = useMealsStore((s) => s.modal);
  const closePlanModal = useMealsStore((s) => s.closePlanModal);

  const [isMounted, setIsMounted] = useState(false);
  const [title, setTitle] = useState('');
  const [isFocused, setIsFocused] = useState(false);

  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const progress = useSharedValue(0);
  const isClosingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (modal.visible) {
      isClosingRef.current = false;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (focusTimerRef.current) {
        clearTimeout(focusTimerRef.current);
        focusTimerRef.current = null;
      }
      cancelAnimation(progress);
      progress.value = 0;
      setTitle(modal.initialTitle);
      setIsMounted(true);

      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (!isClosingRef.current) {
          progress.value = withTiming(1, {
            duration: 190,
            easing: Easing.out(Easing.cubic),
          });
        }
      });

      // Focus input after entrance animation finishes so the keyboard never
      // causes a layout jump mid-transition.
      focusTimerRef.current = setTimeout(() => {
        if (!isClosingRef.current) {
          inputRef.current?.focus();
        }
      }, 210);
    }

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (focusTimerRef.current) {
        clearTimeout(focusTimerRef.current);
        focusTimerRef.current = null;
      }
    };
  }, [modal.visible, modal.initialTitle, progress]);

  const finishClose = useCallback(
    (afterClose?: () => void) => {
      isClosingRef.current = false;
      setIsMounted(false);
      closePlanModal();
      afterClose?.();
    },
    [closePlanModal]
  );

  const handleClose = useCallback(
    (afterClose?: () => void) => {
      if (!isMounted || isClosingRef.current) return;
      isClosingRef.current = true;
      if (focusTimerRef.current) {
        clearTimeout(focusTimerRef.current);
        focusTimerRef.current = null;
      }
      Keyboard.dismiss();

      progress.value = withTiming(
        0,
        {
          duration: 140,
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

  useEffect(() => {
    if (!isMounted) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });
    return () => sub.remove();
  }, [isMounted, handleClose]);

  const handleSave = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const submitFn = modal.onSubmit;
    handleClose(() => {
      submitFn?.(trimmed);
    });
  };

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.94 + progress.value * 0.06 }],
  }));

  if (!isMounted) return null;

  const isEdit = modal.mode === 'edit';
  const canSubmit = title.trim().length > 0;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 80 }]}>
      {/* Blurred Backdrop in the same window hierarchy as BlurTargetView */}
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
        <BlurView
          blurTarget={blurTargetRef}
          blurMethod="dimezisBlurView"
          intensity={24}
          tint="dark"
          style={StyleSheet.absoluteFill}
        />
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15, 23, 42, 0.22)' }]}
          onPress={() => handleClose()}
        />
      </Animated.View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled={Platform.OS === 'ios'}
        pointerEvents="box-none"
        className="flex-1 items-center justify-center px-6"
      >
        {/* Simple Centered Popup Card */}
        <Animated.View
          needsOffscreenAlphaCompositing
          style={cardStyle}
          className="w-full max-w-[340px] bg-surface rounded-2xl border border-border p-5"
        >
          <Text
            style={{ fontFamily: fonts.bold }}
            className="text-[18px] text-text-primary tracking-tight mb-1"
          >
            {isEdit ? 'Rename meal plan' : 'New meal plan'}
          </Text>
          <Text
            style={{ fontFamily: fonts.regular }}
            className="text-xs text-text-secondary mb-4"
          >
            Give your weekly meal plan a simple name
          </Text>

          <View
            className={`flex-row items-center bg-background h-[50px] rounded-xl border px-3.5 mb-5 ${
              isFocused ? 'border-primary-dark' : 'border-border'
            }`}
          >
            <TextInput
              ref={inputRef}
              value={title}
              onChangeText={setTitle}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="e.g. My meal plan"
              placeholderTextColor={colors.textSecondary}
              maxLength={60}
              returnKeyType="done"
              onSubmitEditing={handleSave}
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

          <View className="flex-row gap-2.5">
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => handleClose()}
              className="flex-1 h-[48px] rounded-xl bg-surface-low items-center justify-center"
            >
              <Text style={{ fontFamily: fonts.semiBold }} className="text-sm text-text-primary">
                Cancel
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              disabled={!canSubmit}
              onPress={handleSave}
              className={`flex-1 h-[48px] rounded-xl bg-primary items-center justify-center ${
                !canSubmit ? 'opacity-50' : ''
              }`}
            >
              <Text style={{ fontFamily: fonts.bold }} className="text-sm text-on-primary">
                {isEdit ? 'Save' : 'Create'}
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
};
