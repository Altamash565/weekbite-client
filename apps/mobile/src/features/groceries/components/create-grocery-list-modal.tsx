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
import { useGroceriesStore } from '../store/groceries.store';

export const CreateGroceryListModal: React.FC = () => {
  const blurTargetRef = useBlurTargetRef();
  const modal = useGroceriesStore((s) => s.modal);
  const closeListModal = useGroceriesStore((s) => s.closeListModal);

  const [isMounted, setIsMounted] = useState(false);
  const [name, setName] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [selection, setSelection] = useState<{ start: number; end: number } | undefined>(
    undefined
  );

  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const progress = useSharedValue(0);
  const isClosingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectionClearedRef = useRef(false);

  useEffect(() => {
    if (modal.visible) {
      isClosingRef.current = false;
      selectionClearedRef.current = false;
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
      setName(modal.initialName);
      setSelection(
        modal.selectAllOnFocus && modal.initialName.length > 0
          ? { start: 0, end: modal.initialName.length }
          : undefined
      );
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

      // Focus after entrance animation so keyboard never causes a layout jump mid-transition.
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
  }, [modal.visible, modal.initialName, modal.selectAllOnFocus, progress]);

  const finishClose = useCallback(
    (afterClose?: () => void) => {
      isClosingRef.current = false;
      setIsMounted(false);
      setSelection(undefined);
      closeListModal();
      afterClose?.();
    },
    [closeListModal]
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

  const handleChangeText = (value: string) => {
    if (!selectionClearedRef.current) {
      selectionClearedRef.current = true;
      setSelection(undefined);
    }
    setName(value);
  };

  const handleSave = () => {
    const trimmed = name.trim();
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
  const canSubmit = name.trim().length > 0;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 80 }]}>
      {/* Blurred backdrop in the same window hierarchy as BlurTargetView */}
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
        <BlurView
          blurTarget={blurTargetRef}
          blurMethod="dimezisBlurView"
          intensity={26}
          tint="light"
          style={StyleSheet.absoluteFill}
        />
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15, 23, 42, 0.16)' }]}
          onPress={() => handleClose()}
        />
      </Animated.View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled={Platform.OS === 'ios'}
        pointerEvents="box-none"
        className="flex-1 items-center justify-center px-5"
      >
        <Animated.View
          needsOffscreenAlphaCompositing
          style={[cardStyle, styles.cardShadow]}
          className="w-full max-w-[380px] bg-surface rounded-2xl border border-border/70 px-5 pt-4 pb-5"
        >
          {/* Header Row: Title + Close X */}
          <View className="flex-row items-center justify-between mb-4">
            <Text
              style={{ fontFamily: fonts.semiBold }}
              className="text-[18px] text-text-primary tracking-tight"
            >
              {isEdit ? 'Rename list' : 'Create a new list'}
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleClose()}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Close modal"
              className="w-8 h-8 items-center justify-center -mr-1.5"
            >
              <Ionicons name="close" size={22} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Label */}
          <Text
            style={{ fontFamily: fonts.semiBold }}
            className="text-[15px] text-text-primary mb-2"
          >
            List name
          </Text>

          {/* Input */}
          <View
            className={`flex-row items-center bg-surface h-[52px] rounded-xl border px-3.5 mb-4 ${
              isFocused ? 'border-primary-dark' : 'border-border'
            }`}
          >
            <TextInput
              ref={inputRef}
              value={name}
              onChangeText={handleChangeText}
              selection={selection}
              onSelectionChange={(e) => {
                const { start, end } = e.nativeEvent.selection;
                if (
                  selection &&
                  isFocused &&
                  !selectionClearedRef.current &&
                  (start !== selection.start || end !== selection.end)
                ) {
                  selectionClearedRef.current = true;
                  setSelection(undefined);
                }
              }}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              selectTextOnFocus={modal.selectAllOnFocus}
              placeholder="e.g. Weekend Grocery Run"
              placeholderTextColor={colors.textSecondary}
              maxLength={80}
              returnKeyType="done"
              onSubmitEditing={handleSave}
              selectionColor={colors.primaryTint}
              style={{ fontFamily: fonts.medium }}
              className="flex-1 h-full text-[15.5px] text-text-primary"
            />
          </View>

          {/* Full-width Primary Button */}
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={!canSubmit}
            onPress={handleSave}
            className={`w-full h-[50px] rounded-xl bg-primary items-center justify-center ${
              !canSubmit ? 'opacity-50' : ''
            }`}
          >
            <Text
              style={{ fontFamily: fonts.bold }}
              className="text-[15.5px] text-on-primary"
            >
              {isEdit ? 'Save' : 'Create'}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  cardShadow: {
    shadowColor: '#0F1F0F',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 8,
  },
});
