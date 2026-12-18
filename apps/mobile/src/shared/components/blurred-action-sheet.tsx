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
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useBlurTargetRef } from '../services/blur-target';
import { useActionSheetStore } from '../services/action-sheet';
import { colors, fonts } from '../theme/tokens';

/**
 * Root-level blurred bottom action sheet host.
 * Mounted alongside BlurTargetView so expo-blur works cleanly on both Android and iOS
 * for all grouped option sheets across recipes and meals.
 */
export const BlurredActionSheetHost: React.FC = () => {
  const insets = useSafeAreaInsets();
  const blurTargetRef = useBlurTargetRef();
  const visible = useActionSheetStore((s) => s.visible);
  const title = useActionSheetStore((s) => s.title);
  const variant = useActionSheetStore((s) => s.variant);
  const sections = useActionSheetStore((s) => s.sections);
  const storeClose = useActionSheetStore((s) => s.closeSheet);

  const [isMounted, setIsMounted] = useState(false);
  const progress = useSharedValue(0);
  const isClosingRef = useRef(false);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (visible) {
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
  }, [visible, progress]);

  const finishClose = useCallback(
    (afterClose?: () => void) => {
      isClosingRef.current = false;
      setIsMounted(false);
      storeClose();
      afterClose?.();
    },
    [storeClose]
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

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 420 }],
  }));

  if (!isMounted) return null;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 75 }]} className="justify-end">
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
        <BlurView
          blurTarget={blurTargetRef}
          blurMethod="dimezisBlurView"
          intensity={26}
          tint="light"
          style={StyleSheet.absoluteFill}
        />
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15, 23, 42, 0.14)' }]}
          onPress={() => handleClose()}
        />
      </Animated.View>

      <Animated.View
        style={[
          sheetStyle,
          { paddingBottom: Math.max(insets.bottom + 14, 28) },
          variant === 'plain'
            ? {
                shadowColor: '#0F1F0F',
                shadowOffset: { width: 0, height: -8 },
                shadowOpacity: 0.08,
                shadowRadius: 24,
                elevation: 16,
              }
            : undefined,
        ]}
        className={
          variant === 'plain'
            ? 'bg-surface rounded-t-[30px] px-5 pt-3'
            : 'bg-surface rounded-t-[28px] px-4 pt-2.5 border-t border-border/60'
        }
      >
        <View
          className={
            variant === 'plain'
              ? 'w-11 h-1 rounded-full bg-[#DCE1DC] self-center mt-0.5 mb-5'
              : 'w-10 h-1 rounded-full bg-border self-center mb-3 mt-0.5'
          }
        />

        {Boolean(title) && (
          <Text
            style={{
              fontFamily: fonts.bold,
              ...(variant === 'plain'
                ? { fontSize: 19, letterSpacing: -0.35, color: '#111611' }
                : null),
            }}
            className={
              variant === 'plain'
                ? 'text-center px-4 mb-5'
                : 'text-sm text-text-secondary text-center px-4 mb-3'
            }
            numberOfLines={1}
          >
            {title}
          </Text>
        )}

        {sections.map((section, sectionIdx) => {
          const isLastSection = sectionIdx === sections.length - 1;
          const mbClass = isLastSection ? '' : 'mb-2.5';

          if (section.type === 'slots') {
            return (
              <View
                key={`slots-${sectionIdx}`}
                className={`bg-surface-low rounded-[22px] p-4 ${mbClass}`}
              >
                <Text
                  style={{ fontFamily: fonts.semiBold }}
                  className="text-xs text-text-secondary uppercase tracking-wider mb-2.5"
                >
                  {section.title}
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {section.options.map((opt) => (
                    <TouchableOpacity
                      key={opt.id}
                      activeOpacity={0.75}
                      disabled={opt.active}
                      onPress={() => handleClose(opt.onPress)}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                      className={`px-3.5 py-2 rounded-full border ${
                        opt.active
                          ? 'bg-primary border-primary'
                          : 'bg-surface border-border'
                      }`}
                    >
                      <Text
                        style={{ fontFamily: fonts.semiBold }}
                        className={`text-xs ${
                          opt.active ? 'text-on-primary' : 'text-text-primary'
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            );
          }

          if (variant === 'plain') {
            return (
              <View key={`plain-${sectionIdx}`} className={mbClass}>
                {section.rows.map((row, rowIdx) => {
                  const isLastRow = rowIdx === section.rows.length - 1;
                  const rowColor = row.destructive ? colors.error : '#111611';
                  const iconColor = row.iconColor ?? rowColor;

                  return (
                    <React.Fragment key={row.id}>
                      <TouchableOpacity
                        activeOpacity={0.55}
                        onPress={() => handleClose(row.onPress)}
                        className="flex-row items-center px-1.5 py-4 min-h-[60px]"
                      >
                        <View className="w-9 h-9 rounded-xl bg-surface-low/80 items-center justify-center mr-3.5">
                          {row.renderIcon ? (
                            row.renderIcon()
                          ) : (
                            <Ionicons name={row.icon} size={20} color={iconColor} />
                          )}
                        </View>
                        <Text
                          style={{
                            fontFamily: fonts.bold,
                            color: rowColor,
                            letterSpacing: -0.15,
                          }}
                          className="text-[16px] flex-1"
                        >
                          {row.label}
                        </Text>
                      </TouchableOpacity>

                      {!isLastRow && <View className="h-[1px] bg-[#EEF1ED] ml-14 mr-1" />}
                    </React.Fragment>
                  );
                })}
              </View>
            );
          }

          return (
            <View
              key={`rows-${sectionIdx}`}
              className={`bg-surface-low rounded-[22px] overflow-hidden ${mbClass}`}
            >
              {section.rows.map((row, rowIdx) => {
                const isLastRow = rowIdx === section.rows.length - 1;
                const rowColor = row.destructive ? colors.error : colors.textPrimary;
                const iconColor = row.iconColor ?? rowColor;

                return (
                  <React.Fragment key={row.id}>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => handleClose(row.onPress)}
                      className="flex-row items-center justify-between px-4 py-4"
                    >
                      <Text
                        style={{ fontFamily: fonts.bold, color: rowColor }}
                        className="text-[16px]"
                      >
                        {row.label}
                      </Text>
                      <Ionicons name={row.icon} size={20} color={iconColor} />
                    </TouchableOpacity>

                    {!isLastRow && <View className="h-[1px] bg-border mx-4" />}
                  </React.Fragment>
                );
              })}
            </View>
          );
        })}
      </Animated.View>
    </View>
  );
};
