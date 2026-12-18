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
import { useFavorites, useToggleFavorite } from '../hooks/useRecipes';
import { useCollectionsStore } from '../store/collections.store';
import { useBlurTargetRef } from '../../../shared/services/blur-target';
import { toast } from '../../../shared/services/toast';
import { colors, fonts } from '../../../shared/theme/tokens';

type ModalView = 'select' | 'create';

/**
 * Blurred centered popup modal shown when saving/favouriting a recipe.
 * Matches the exact Create a new collection card layout from the design reference:
 *  - Shows a checklist of existing collections + Favourites (when collections exist)
 *  - Opens directly on "Create a new collection" when no custom collections exist yet
 *    (or when tapping "+ Create a new collection")
 */
export const SaveToCollectionModal: React.FC = () => {
  const blurTargetRef = useBlurTargetRef();
  const saveModal = useCollectionsStore((s) => s.saveModal);
  const collections = useCollectionsStore((s) => s.collections);
  const closeSaveModal = useCollectionsStore((s) => s.closeSaveModal);
  const createCollection = useCollectionsStore((s) => s.createCollection);
  const addRecipeToCollection = useCollectionsStore((s) => s.addRecipeToCollection);
  const removeRecipeFromCollection = useCollectionsStore((s) => s.removeRecipeFromCollection);

  const { data: favorites = [] } = useFavorites();
  const toggleFavoriteMutation = useToggleFavorite();

  const [isMounted, setIsMounted] = useState(false);
  const [view, setView] = useState<ModalView>('create');
  const [collectionName, setCollectionName] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const progress = useSharedValue(0);
  const isClosingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recipeId = saveModal.recipeId ?? '';

  const isCurrentlyFavorited = useMemo(
    () => favorites.some((f) => f.recipeId === recipeId),
    [favorites, recipeId]
  );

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

  useEffect(() => {
    if (saveModal.visible && saveModal.recipeId) {
      isClosingRef.current = false;
      clearTimers();
      cancelAnimation(progress);
      progress.value = 0;

      const existing = new Set<string>();
      for (const col of collections) {
        if (col.recipeIds.includes(saveModal.recipeId)) {
          existing.add(col.id);
        }
      }
      setSelectedIds(existing);
      setCollectionName('');
      const initialView: ModalView = collections.length === 0 ? 'create' : 'select';
      setView(initialView);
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

      if (initialView === 'create') {
        focusTimerRef.current = setTimeout(() => {
          if (!isClosingRef.current) {
            inputRef.current?.focus();
          }
        }, 210);
      }
    }

    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveModal.visible, saveModal.recipeId, clearTimers, progress]);

  const finishClose = useCallback(
    (afterClose?: () => void) => {
      isClosingRef.current = false;
      setIsMounted(false);
      setCollectionName('');
      setIsFocused(false);
      closeSaveModal();
      afterClose?.();
    },
    [closeSaveModal]
  );

  const handleClose = useCallback(
    (afterClose?: () => void) => {
      if (!isMounted || isClosingRef.current) return;
      isClosingRef.current = true;
      clearTimers();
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
    [clearTimers, finishClose, isMounted, progress]
  );

  useEffect(() => {
    if (!isMounted) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (view === 'create' && collections.length > 0) {
        Keyboard.dismiss();
        setView('select');
        return true;
      }
      handleClose();
      return true;
    });
    return () => sub.remove();
  }, [isMounted, view, collections.length, handleClose]);

  const handleCreateAndSave = () => {
    const trimmed = collectionName.trim();
    if (!trimmed || !recipeId) return;

    const targetRecipeId = recipeId;
    const needsFavorite = !isCurrentlyFavorited;

    handleClose(() => {
      const created = createCollection(trimmed);
      addRecipeToCollection(created.id, targetRecipeId);
      if (needsFavorite) {
        toggleFavoriteMutation.mutate({ recipeId: targetRecipeId, isFavorited: false });
      } else {
        toast.success('Saved to collection', created.name);
      }
    });
  };

  const handleSaveToFavouritesOnly = () => {
    if (!recipeId) return;
    const targetRecipeId = recipeId;
    const needsFavorite = !isCurrentlyFavorited;

    handleClose(() => {
      if (needsFavorite) {
        toggleFavoriteMutation.mutate({ recipeId: targetRecipeId, isFavorited: false });
      } else {
        toast.success('Already in Favourites');
      }
    });
  };

  const handleToggleCollectionId = (collectionId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(collectionId)) {
        next.delete(collectionId);
      } else {
        next.add(collectionId);
      }
      return next;
    });
  };

  const handleSaveSelections = () => {
    if (!recipeId) return;
    const targetRecipeId = recipeId;
    const needsFavorite = !isCurrentlyFavorited;
    const nextIds = new Set(selectedIds);

    handleClose(() => {
      for (const col of collections) {
        const hadRecipe = col.recipeIds.includes(targetRecipeId);
        const shouldHaveRecipe = nextIds.has(col.id);
        if (shouldHaveRecipe && !hadRecipe) {
          addRecipeToCollection(col.id, targetRecipeId);
        } else if (!shouldHaveRecipe && hadRecipe) {
          removeRecipeFromCollection(col.id, targetRecipeId);
        }
      }

      if (needsFavorite) {
        toggleFavoriteMutation.mutate({ recipeId: targetRecipeId, isFavorited: false });
      } else {
        toast.success('Collections updated');
      }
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

  const canCreate = collectionName.trim().length > 0;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 82 }]}>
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
          {view === 'create' ? (
            <>
              {/* Header Row */}
              <View className="flex-row items-center justify-between mb-4">
                <View className="flex-row items-center">
                  {collections.length > 0 && (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        Keyboard.dismiss();
                        setView('select');
                      }}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      accessibilityLabel="Back to collections"
                      className="w-7 h-7 items-center justify-center mr-1.5 -ml-1"
                    >
                      <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
                    </TouchableOpacity>
                  )}
                  <Text
                    style={{ fontFamily: fonts.semiBold }}
                    className="text-[18px] text-text-primary tracking-tight"
                  >
                    Create a new collection
                  </Text>
                </View>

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
                  value={collectionName}
                  onChangeText={setCollectionName}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                  placeholder="Breakfast, lunch, dinner, etc."
                  placeholderTextColor={colors.textSecondary}
                  maxLength={60}
                  returnKeyType="done"
                  onSubmitEditing={handleCreateAndSave}
                  style={{ fontFamily: fonts.medium }}
                  className="flex-1 h-full text-[15px] text-text-primary"
                />
                {Boolean(collectionName) && (
                  <TouchableOpacity
                    onPress={() => setCollectionName('')}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close-circle" size={17} color={colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </View>

              {/* Full-width Primary Create Button */}
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={!canCreate}
                onPress={handleCreateAndSave}
                className={`w-full h-[50px] rounded-xl bg-primary items-center justify-center ${
                  !canCreate ? 'opacity-50' : ''
                }`}
              >
                <Text
                  style={{ fontFamily: fonts.bold }}
                  className="text-[15.5px] text-on-primary"
                >
                  Create
                </Text>
              </TouchableOpacity>

              {/* Optional quick skip to save only in Favourites */}
              {!isCurrentlyFavorited && collections.length === 0 && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleSaveToFavouritesOnly}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  className="mt-3 py-1 items-center"
                >
                  <Text
                    style={{ fontFamily: fonts.medium }}
                    className="text-[13px] text-text-secondary"
                  >
                    Just save to Favourites
                  </Text>
                </TouchableOpacity>
              )}
            </>
          ) : (
            <>
              {/* Select Collection Header */}
              <View className="flex-row items-center justify-between mb-3">
                <Text
                  style={{ fontFamily: fonts.semiBold }}
                  className="text-[18px] text-text-primary tracking-tight"
                >
                  Save to collection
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

              {/* Existing Collections Checklist */}
              <ScrollView
                style={{ maxHeight: 240 }}
                showsVerticalScrollIndicator={false}
                className="mb-3"
              >
                <View className="bg-surface-low rounded-2xl overflow-hidden">
                  {collections.map((col, index) => {
                    const isChecked = selectedIds.has(col.id);
                    const isLast = index === collections.length - 1;
                    return (
                      <React.Fragment key={col.id}>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() => handleToggleCollectionId(col.id)}
                          className="flex-row items-center justify-between px-4 min-h-[50px]"
                        >
                          <View className="flex-1 pr-3">
                            <Text
                              style={{ fontFamily: fonts.semiBold }}
                              className="text-[15px] text-text-primary"
                              numberOfLines={1}
                            >
                              {col.name}
                            </Text>
                          </View>

                          <View
                            className={`w-[22px] h-[22px] rounded-[6px] items-center justify-center ${
                              isChecked
                                ? 'bg-primary-dark'
                                : 'bg-surface border border-border'
                            }`}
                          >
                            {isChecked && (
                              <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                            )}
                          </View>
                        </TouchableOpacity>
                        {!isLast && <View className="h-[1px] bg-border mx-4" />}
                      </React.Fragment>
                    );
                  })}
                </View>
              </ScrollView>

              {/* Create new collection shortcut */}
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                  setView('create');
                  setTimeout(() => inputRef.current?.focus(), 100);
                }}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                className="flex-row items-center justify-center py-2.5 mb-3 rounded-xl border border-border bg-surface"
              >
                <Ionicons name="add" size={18} color={colors.textPrimary} />
                <Text
                  style={{ fontFamily: fonts.semiBold }}
                  className="text-[14px] text-text-primary ml-1"
                >
                  Create a new collection
                </Text>
              </TouchableOpacity>

              {/* Save Button */}
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleSaveSelections}
                className="w-full h-[50px] rounded-xl bg-primary items-center justify-center"
              >
                <Text
                  style={{ fontFamily: fonts.bold }}
                  className="text-[15.5px] text-on-primary"
                >
                  Save
                </Text>
              </TouchableOpacity>
            </>
          )}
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
