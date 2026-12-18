import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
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
import { useAddGroceryItem, useGroceryList } from '../hooks/useGroceries';
import { useGroceriesStore } from '../store/groceries.store';
import { toast } from '../../../shared/services/toast';
import { colors, fonts } from '../../../shared/theme/tokens';

const DEFAULT_SUGGESTIONS = [
  'Milk',
  'Eggs',
  'Butter',
  'Chicken',
  'Potatoes',
  'Lettuce',
  'Tomatoes',
  'Onions',
  'Spaghetti',
  'Sour cream',
];

/**
 * Root-level Reanimated full-screen overlay for adding grocery items.
 * Matches MealPickerModal so transitions glide cleanly at 60/120fps on the UI thread
 * with zero native Android Dialog flicker or status bar jump.
 */
export const AddGroceryItemsModal: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  const addItemsModal = useGroceriesStore((s) => s.addItemsModal);
  const closeAddItemsModal = useGroceriesStore((s) => s.closeAddItemsModal);

  const listId = addItemsModal.listId ?? '';
  const { data: list } = useGroceryList(listId);
  const addItemMutation = useAddGroceryItem(listId);

  const [isMounted, setIsMounted] = useState(false);
  const [itemText, setItemText] = useState('');
  const [isFocused, setIsFocused] = useState(false);

  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const progress = useSharedValue(0);
  const isClosingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const uncheckedNames = useMemo(() => {
    const items = list?.items ?? [];
    return new Set(
      items
        .filter((i) => !i.isPurchased)
        .map((i) => i.name.trim().toLowerCase())
    );
  }, [list?.items]);

  const filteredSuggestions = useMemo(() => {
    const query = itemText.trim().toLowerCase();
    if (!query) return DEFAULT_SUGGESTIONS;
    return DEFAULT_SUGGESTIONS.filter((s) => s.toLowerCase().includes(query));
  }, [itemText]);

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (focusTimerRef.current) {
      clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }
  }, []);

  const finishClose = useCallback(() => {
    isClosingRef.current = false;
    setIsMounted(false);
    setItemText('');
    setIsFocused(false);
    closeAddItemsModal();
  }, [closeAddItemsModal]);

  const handleClose = useCallback(() => {
    if (!isMounted || isClosingRef.current) return;
    isClosingRef.current = true;
    clearTimers();
    Keyboard.dismiss();

    progress.value = withTiming(
      0,
      {
        duration: 210,
        easing: Easing.bezier(0.32, 0, 0.67, 0),
      },
      (finished) => {
        if (finished) {
          runOnJS(finishClose)();
        }
      }
    );
  }, [clearTimers, finishClose, isMounted, progress]);

  useEffect(() => {
    if (addItemsModal.visible && addItemsModal.listId) {
      isClosingRef.current = false;
      clearTimers();
      cancelAnimation(progress);
      progress.value = 0;
      setItemText('');
      setIsFocused(false);
      setIsMounted(true);

      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (!isClosingRef.current) {
          progress.value = withTiming(1, {
            duration: 280,
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          });
        }
      });
    } else if (isMounted && !isClosingRef.current) {
      handleClose();
    }

    return clearTimers;
  }, [addItemsModal.visible, addItemsModal.listId, isMounted, clearTimers, handleClose, progress]);

  useEffect(() => {
    if (!isMounted) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleClose();
      return true;
    });
    return () => sub.remove();
  }, [isMounted, handleClose]);

  const handleAdd = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed || !listId) return;
    addItemMutation.mutate(
      { name: trimmed, quantity: '1' },
      {
        onError: (err) => {
          toast.error('Failed to add item', err.message);
        },
      }
    );
  };

  const handleSubmitCustom = () => {
    const trimmed = itemText.trim();
    if (!trimmed) return;
    handleAdd(trimmed);
    setItemText('');
  };

  const handlePressSuggestion = (name: string) => {
    if (uncheckedNames.has(name.toLowerCase())) return;
    handleAdd(name);
  };

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * Math.max(windowHeight * 0.9, 600) }],
  }));

  if (!isMounted) return null;

  const canAdd = itemText.trim().length > 0;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 85 }]}>
      {/* Subtle fading backdrop */}
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15, 23, 42, 0.18)' }]}
          onPress={handleClose}
        />
      </Animated.View>

      {/* Smoothly gliding full-screen sheet */}
      <Animated.View style={[StyleSheet.absoluteFill, sheetStyle]} className="bg-surface">
        <KeyboardAvoidingView
          className="flex-1 bg-surface"
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          enabled={Platform.OS === 'ios'}
        >
          <View
            className="flex-1 bg-surface"
            style={{
              paddingTop: Math.max(insets.top, 12),
              paddingBottom: Math.max(insets.bottom, 12),
            }}
          >
            {/* Header Row */}
            <View className="px-5 pt-3 pb-3 flex-row items-center justify-between">
              <Text
                style={{ fontFamily: fonts.bold }}
                className="text-[19px] text-text-primary tracking-tight"
              >
                Add items to list
              </Text>

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleClose}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel="Close add items modal"
                className="w-10 h-10 rounded-full items-center justify-center -mr-2"
              >
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Add Item Input Row */}
            <View className="px-5 pb-5 flex-row items-center gap-2.5">
              <View
                className={`flex-1 flex-row items-center bg-surface h-[48px] rounded-xl border px-3.5 ${
                  isFocused ? 'border-primary-dark' : 'border-border'
                }`}
              >
                <TextInput
                  ref={inputRef}
                  value={itemText}
                  onChangeText={setItemText}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  placeholder="Add item"
                  placeholderTextColor={colors.textSecondary}
                  returnKeyType="done"
                  onSubmitEditing={handleSubmitCustom}
                  maxLength={80}
                  style={{ fontFamily: fonts.medium }}
                  className="flex-1 h-full text-[15px] text-text-primary"
                />
                {Boolean(itemText) && (
                  <TouchableOpacity
                    onPress={() => setItemText('')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close-circle" size={17} color={colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={!canAdd}
                onPress={handleSubmitCustom}
                className={`h-[48px] px-5 rounded-xl bg-primary items-center justify-center ${
                  !canAdd ? 'opacity-50' : ''
                }`}
              >
                <Text
                  style={{ fontFamily: fonts.bold }}
                  className="text-[15px] text-on-primary"
                >
                  Add
                </Text>
              </TouchableOpacity>
            </View>

            {/* Suggestions Section */}
            <ScrollView
              className="flex-1 px-5"
              contentContainerStyle={{ paddingBottom: 28 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {filteredSuggestions.length > 0 && (
                <>
                  <Text
                    style={{ fontFamily: fonts.medium }}
                    className="text-[13.5px] text-text-secondary mb-2.5 ml-1"
                  >
                    Suggestions
                  </Text>

                  <View className="bg-surface-low rounded-2xl overflow-hidden">
                    {filteredSuggestions.map((suggestion, index) => {
                      const isAdded = uncheckedNames.has(suggestion.toLowerCase());
                      const isLast = index === filteredSuggestions.length - 1;

                      return (
                        <React.Fragment key={suggestion}>
                          <TouchableOpacity
                            activeOpacity={isAdded ? 1 : 0.6}
                            disabled={isAdded}
                            onPress={() => handlePressSuggestion(suggestion)}
                            className="flex-row items-center justify-between px-4 min-h-[52px]"
                          >
                            <Text
                              style={{ fontFamily: fonts.semiBold }}
                              className={`text-[15px] ${
                                isAdded ? 'text-text-secondary' : 'text-text-primary'
                              }`}
                            >
                              {suggestion}
                            </Text>

                            {isAdded ? (
                              <Ionicons
                                name="checkmark-circle"
                                size={24}
                                color={colors.primaryDark}
                              />
                            ) : (
                              <Ionicons
                                name="add-circle-outline"
                                size={24}
                                color={colors.textPrimary}
                              />
                            )}
                          </TouchableOpacity>
                          {!isLast && <View className="h-[1px] bg-border mx-4" />}
                        </React.Fragment>
                      );
                    })}
                  </View>
                </>
              )}

              {filteredSuggestions.length === 0 && Boolean(itemText.trim()) && (
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={handleSubmitCustom}
                  className="flex-row items-center justify-between bg-surface-low rounded-2xl px-4 min-h-[52px]"
                >
                  <Text
                    style={{ fontFamily: fonts.semiBold }}
                    className="text-[15px] text-text-primary flex-1 pr-3"
                    numberOfLines={1}
                  >
                    Add &ldquo;{itemText.trim()}&rdquo;
                  </Text>
                  <Ionicons name="add-circle-outline" size={24} color={colors.primaryDark} />
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Animated.View>
    </View>
  );
};
