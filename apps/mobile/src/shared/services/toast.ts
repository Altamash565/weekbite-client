import { create } from 'zustand';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastData {
  id: string;
  type: ToastType;
  message: string;
  subMessage?: string;
  duration?: number;
}

interface ToastState {
  currentToast: ToastData | null;
  show: (message: string, type?: ToastType, duration?: number, subMessage?: string) => void;
  hide: () => void;
}

export const useToastStore = create<ToastState>((set) => ({
  currentToast: null,
  show: (message, type = 'success', duration = 2500, subMessage) => {
    const id = `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    set({ currentToast: { id, type, message, subMessage, duration } });
  },
  hide: () => set({ currentToast: null }),
}));

export const toast = {
  show: (message: string, type: ToastType = 'success', duration?: number, subMessage?: string) =>
    useToastStore.getState().show(message, type, duration, subMessage),
  success: (message: string, subMessage?: string, duration?: number) =>
    useToastStore.getState().show(message, 'success', duration, subMessage),
  error: (message: string, subMessage?: string, duration?: number) =>
    useToastStore.getState().show(message, 'error', duration, subMessage),
  info: (message: string, subMessage?: string, duration?: number) =>
    // Show checkmark for completed info actions as requested by user
    useToastStore.getState().show(message, 'success', duration, subMessage),
  warning: (message: string, subMessage?: string, duration?: number) =>
    useToastStore.getState().show(message, 'warning', duration, subMessage),
  hide: () => useToastStore.getState().hide(),
};
