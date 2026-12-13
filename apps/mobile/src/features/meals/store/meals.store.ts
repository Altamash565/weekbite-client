import { create } from 'zustand';
import { MealType } from '../types/meals.types';

export type MealPlanSortOrder = 'newest' | 'oldest';
export type MealTypeSelection = MealType | 'ANY';

export interface CustomMealPlanWeek {
  weekStartIso: string; // Sunday YYYY-MM-DD
  title: string;
  createdAt: number;
}

export interface MealPlanModalConfig {
  visible: boolean;
  mode: 'create' | 'edit';
  initialTitle: string;
  onSubmit: ((title: string) => void) | null;
}

export interface MealTypeSheetConfig {
  visible: boolean;
  onSelect: ((selection: MealTypeSelection) => void) | null;
}

interface MealsUiState {
  sortOrder: MealPlanSortOrder;
  customPlans: Record<string, CustomMealPlanWeek>;
  modal: MealPlanModalConfig;
  mealTypeSheet: MealTypeSheetConfig;
  toggleSortOrder: () => void;
  upsertPlanMeta: (weekStartIso: string, title: string) => void;
  renamePlanMeta: (weekStartIso: string, title: string) => void;
  removePlanMeta: (weekStartIso: string) => void;
  openPlanModal: (config: {
    mode: 'create' | 'edit';
    initialTitle?: string;
    onSubmit: (title: string) => void;
  }) => void;
  closePlanModal: () => void;
  openMealTypeSheet: (onSelect: (selection: MealTypeSelection) => void) => void;
  closeMealTypeSheet: () => void;
}

export const useMealsStore = create<MealsUiState>((set) => ({
  sortOrder: 'newest',
  customPlans: {},
  modal: {
    visible: false,
    mode: 'create',
    initialTitle: '',
    onSubmit: null,
  },
  mealTypeSheet: {
    visible: false,
    onSelect: null,
  },
  toggleSortOrder: () =>
    set((state) => ({
      sortOrder: state.sortOrder === 'newest' ? 'oldest' : 'newest',
    })),
  upsertPlanMeta: (weekStartIso, title) =>
    set((state) => ({
      customPlans: {
        ...state.customPlans,
        [weekStartIso]: {
          weekStartIso,
          title: title.trim() || 'My meal plan',
          createdAt: state.customPlans[weekStartIso]?.createdAt ?? Date.now(),
        },
      },
    })),
  renamePlanMeta: (weekStartIso, title) =>
    set((state) => ({
      customPlans: {
        ...state.customPlans,
        [weekStartIso]: {
          weekStartIso,
          title: title.trim() || 'My meal plan',
          createdAt: state.customPlans[weekStartIso]?.createdAt ?? Date.now(),
        },
      },
    })),
  removePlanMeta: (weekStartIso) =>
    set((state) => {
      const next = { ...state.customPlans };
      delete next[weekStartIso];
      return { customPlans: next };
    }),
  openPlanModal: ({ mode, initialTitle = '', onSubmit }) =>
    set({
      modal: {
        visible: true,
        mode,
        initialTitle,
        onSubmit,
      },
    }),
  closePlanModal: () =>
    set((state) => ({
      modal: {
        ...state.modal,
        visible: false,
        onSubmit: null,
      },
    })),
  openMealTypeSheet: (onSelect) =>
    set({
      mealTypeSheet: {
        visible: true,
        onSelect,
      },
    }),
  closeMealTypeSheet: () =>
    set({
      mealTypeSheet: {
        visible: false,
        onSelect: null,
      },
    }),
}));
