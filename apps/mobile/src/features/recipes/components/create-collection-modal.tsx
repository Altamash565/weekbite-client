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
import { useCollectionsStore } from '../store/collections.store';

export const CreateCollectionModal: React.FC = () => {
  const blurTargetRef = useBlurTargetRef();
  const modal = useCollectionsStore((s) => s.modal);
  const closeCollectionModal = useCollectionsStore((s) => s.closeCollectionModal);

  const [isMounted, setIsMounted] = useState(false);
  const [name, setName] = useState('');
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
      setName(modal.initialName);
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
  }, [modal.visible, modal.initialName, progress]);

  const finishClose = useCallback(
    (afterClose?: () => void) => {
      isClosingRef.current = false;
      setIsMounted(false);
      closeCollectionModal();
      afterClose?.();
    },
    [closeCollectionModal]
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
              {isEdit ? 'Rename collection' : 'Create a new collection'}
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
            Collection name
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
              onChangeText={setName}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="Breakfast, lunch, dinner, etc."
              placeholderTextColor={colors.textSecondary}
              maxLength={60}
              returnKeyType="done"
              onSubmitEditing={handleSave}
              style={{ fontFamily: fonts.medium }}
              className="flex-1 h-full text-[15px] text-text-primary"
            />
            {Boolean(name) && (
              <TouchableOpacity
                onPress={() => setName('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={17} color={colors.textSecondary} />
              </TouchableOpacity>
            )}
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
