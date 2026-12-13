import React, { createContext, useContext } from 'react';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

type BlurTargetRef = RefObject<ComponentRef<typeof View> | null>;

const BlurTargetContext = createContext<BlurTargetRef | null>(null);

export const BlurTargetProvider = BlurTargetContext.Provider;

export function useBlurTargetRef(): BlurTargetRef | undefined {
  return useContext(BlurTargetContext) ?? undefined;
}
