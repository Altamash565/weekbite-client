import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ProfileUiState {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
}

export const useProfileStore = create<ProfileUiState>((set) => ({
  themeMode: 'light',
  setThemeMode: (mode) => set({ themeMode: mode }),
}));
